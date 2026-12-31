// 리볼버의 가벼운 판 (멀리서 보이는 총): node tools/revolver_lod.mjs models/revolver.glb models/revolver_lo.bin '{"cy":0.281}' 60000   (meshoptimizer 필요). 꼭짓점은 revolver.glb 것을 그대로 쓰고 삼각형 목록만 담는다
import { MeshoptSimplifier as S } from 'meshoptimizer';
import fs from 'fs';
await S.ready; const b=fs.readFileSync(process.argv[2]),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),o=28+n;
const acc=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],c={VEC3:3,VEC2:2,SCALAR:1}[a.type],T=a.componentType==5126?Float32Array:Uint32Array,s=o+(v.byteOffset||0)+(a.byteOffset||0);return new T(b.buffer.slice(b.byteOffset+s,b.byteOffset+s+a.count*c*4))};
const P=acc(0),U=acc(1),N=acc(2),I=acc(3),DR=JSON.parse(process.argv[4]);
const inn=k=>{const x=P[k*3],y=P[k*3+1],z=P[k*3+2];return x>-.0085&&x<.3425&&y>.1212&&y<.4402&&Math.hypot(y-DR.cy,z)<.1625};
const r=[];for(let i=0;i<I.length;i+=3)if(!(inn(I[i])||inn(I[i+1])||inn(I[i+2])))r.push(I[i],I[i+1],I[i+2]);
const A=new Float32Array(P.length/3*5);for(let i=0;i<P.length/3;i++){A.set(N.subarray(i*3,i*3+3),i*5);A.set(U.subarray(i*2,i*2+2),i*5+3)}
const src=new Uint32Array(r);for(const t of [90000,60000,45000]){const [x,e]=S.simplifyWithAttributes(src,P,3,A,5,[.3,.3,.3,.5,.5],null,t*3,.02,[]);console.log(src.length/3,t,x.length/3,e);if(t===+process.argv[5])fs.writeFileSync(process.argv[3],Buffer.from(x.buffer,x.byteOffset,x.byteLength))}
