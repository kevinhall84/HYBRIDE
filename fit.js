/* Standalone FIT activity session parser. Supports FIT 1/2, local definitions,
   both architectures, developer field skipping and compressed timestamps.
   No SDK, external services or tracking. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HybridFit=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const EPOCH=Date.UTC(1989,11,31);
function crc(bytes){let c=0;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c&1)?(c>>>1)^0xa001:c>>>1;}return c;}
function parseSegment(buffer,offset){
 const view=new DataView(buffer), n=view.byteLength;
 const ensure=(p,s,end=n)=>{if(p<0||s<0||p+s>end)throw Error('Fichier FIT tronqué ou invalide.');};
 ensure(offset,12);const header=view.getUint8(offset);if(![12,14].includes(header)||offset+header>n)throw Error('En-tête FIT invalide.');
 if(String.fromCharCode(...new Uint8Array(buffer,offset+8,4))!=='.FIT')throw Error('Ce fichier n’est pas un FIT. Décompresse d’abord le ZIP Garmin si nécessaire.');
 const dataSize=view.getUint32(offset+4,true),end=offset+header+dataSize;ensure(offset+header,dataSize);
 ensure(end,2);
 if(header===14&&view.getUint16(offset+12,true)!==0&&crc(new Uint8Array(buffer,offset,14))!==0)throw Error('CRC de l’en-tête FIT invalide.');
 if(crc(new Uint8Array(buffer,offset,end+2-offset))!==0)throw Error('CRC FIT invalide : fichier corrompu.');
 let p=offset+header,lastTimestamp=null;const defs=new Map(),sessions=[];
 function readField(f,le){ensure(p,f.size,end);let val=null;const type=f.type&31;
 if(f.size===1&&(type===0||type===2||type===10||type===13)){val=view.getUint8(p);if(val===(type===10?0:255))val=null;}
 else if(f.size===1&&type===1){val=view.getInt8(p);if(val===127)val=null;}
 else if(f.size===2&&(type===4||type===11)){val=view.getUint16(p,le);if(val===(type===11?0:65535))val=null;}
 else if(f.size===2&&type===3){val=view.getInt16(p,le);if(val===32767)val=null;}
 else if(f.size===4&&(type===6||type===12)){val=view.getUint32(p,le);if(val===(type===12?0:4294967295))val=null;}
 else if(f.size===4&&type===5){val=view.getInt32(p,le);if(val===2147483647)val=null;}
 p+=f.size;return val;
 }
 while(p<end){
 const h=view.getUint8(p++),compressed=!!(h&128),local=compressed?(h>>5)&3:h&15;
 if(!compressed&&(h&64)){
  ensure(p,5,end);p++;const arch=view.getUint8(p++);if(arch>1)throw Error('Architecture FIT inconnue.');const le=arch===0;
  const global=view.getUint16(p,le);p+=2;const count=view.getUint8(p++),fields=[];
  ensure(p,count*3,end);for(let i=0;i<count;i++)fields.push({num:view.getUint8(p++),size:view.getUint8(p++),type:view.getUint8(p++)});
  const dev=[];if(h&32){ensure(p,1,end);const d=view.getUint8(p++);ensure(p,d*3,end);for(let i=0;i<d;i++){p++;dev.push(view.getUint8(p++));p++;}}
  defs.set(local,{global,le,fields,dev});continue;
 }
 const def=defs.get(local);if(!def)throw Error('Définition FIT manquante.');
 const values={};
 if(compressed){
  if(lastTimestamp===null)throw Error('Horodatage FIT compressé sans référence.');
  const offset=h&31;let ts=lastTimestamp-(lastTimestamp%32)+offset;if(offset<lastTimestamp%32)ts+=32;
  values[253]=ts;lastTimestamp=ts;
 }
 for(const f of def.fields){if(compressed&&f.num===253&&f.size===4)continue;const val=readField(f,def.le);if(val!==null)values[f.num]=val;}
 for(const sz of def.dev){ensure(p,sz,end);p+=sz;}
 if(Number.isFinite(values[253]))lastTimestamp=values[253];
 if(def.global===18){
  const sport=values[5],distance=values[9]/100000,duration=Math.round((values[8]??values[7])/1000);
  const start=values[2]??(Number.isFinite(values[253])?values[253]-((values[7]??values[8]??0)/1000):null);
  if(sport===1&&Number.isFinite(distance)&&distance>0&&Number.isFinite(duration)&&duration>0&&Number.isFinite(start)){
   const d=new Date(EPOCH+start*1000);if(Number.isFinite(d.getTime()))sessions.push({date:[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),distance:+distance.toFixed(3),duration,rpe:0,source:'fit',fitKey:[Math.round(start),Math.round(distance*100000),duration].join('-')});
  }
 }
 }
 return {sessions,next:end+2};
}
function parse(buffer){
 const result=[];let offset=0;
 if(buffer.byteLength<14)throw Error('Fichier FIT tronqué ou invalide.');
 while(offset<buffer.byteLength){const part=parseSegment(buffer,offset);result.push(...part.sessions);offset=part.next;}
 if(!result.length)throw Error('Aucune session de course à pied exploitable dans ce FIT (distance, temps, date et sport requis).');
 return result;
}
return {parse,crc};
});
