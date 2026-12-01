/* Cube geometry and pose solver.
   Adapted from Tag Cube AR by blockie82 (https://github.com/blockie82/tag-cube-ar), MIT licence.

   Every cube uses six consecutive tag36h11 IDs: cube N carries tags 6(N-1) … 6(N-1)+5,
   one per face, in the face order below (0 front, 1 right, 2 back, 3 left, 4 top, 5 bottom).
   tag36h11 has 587 tags, so up to 97 different cubes. */

export const TAGS_PER_CUBE = 6;
export const MAX_CUBES = 97;
export const cubeOfTag = id => Math.floor(id / TAGS_PER_CUBE) + 1;
export const faceOfTag = id => id % TAGS_PER_CUBE;
export const tagFor = (cube, face) => (cube - 1) * TAGS_PER_CUBE + face;

export const TAG_FRAC = 0.76;   // full-size tag (top and bottom faces) as a fraction of the face edge
const FULL_TAG = { s: TAG_FRAC, ou: 0, ov: 0 };
// Bottom face: QR code near the top (it opens the viewer), with room underneath for a logo and subject name.
// Sizes are fractions of the cube edge; v is measured upwards from the face centre, as the face is seen from outside.
export const BOTTOM = { qr: 0.5, qrV: 0.5 - 0.06 - 0.25, logoTop: 0.5 - 0.06 - 0.5 - 0.045, logoBottom: -0.5 + 0.1 };
export const FACES = [
  { id:0, name:'Front',  C:[0,0,0.5],  U:[1,0,0],  V:[0,1,0],  col:1, row:1, tag:FULL_TAG },
  { id:1, name:'Right',  C:[0.5,0,0],  U:[0,0,-1], V:[0,1,0],  col:2, row:1, tag:FULL_TAG },
  { id:2, name:'Back',   C:[0,0,-0.5], U:[-1,0,0], V:[0,1,0],  col:3, row:1, tag:FULL_TAG },
  { id:3, name:'Left',   C:[-0.5,0,0], U:[0,0,1],  V:[0,1,0],  col:0, row:1, tag:FULL_TAG },
  { id:4, name:'Top',    C:[0,0.5,0],  U:[1,0,0],  V:[0,0,-1], col:1, row:0, tag:FULL_TAG },
  { id:5, name:'Bottom', C:[0,-0.5,0], U:[1,0,0],  V:[0,0,1],  col:1, row:2, tag:FULL_TAG },
];
const cross = (a,b)=>[a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm = a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
FACES.forEach(f=>{ f.N = cross(f.U,f.V); });

// Tag corners in the order the detector returns them: TL, TR, BR, BL of the tag as printed.
// tagCentre: centre of the tag on the face (cube units)
const tagCentre = f => [0,1,2].map(k=>f.C[k]+f.tag.ou*f.U[k]+f.tag.ov*f.V[k]);
function tagCorners3D(f){
  const a = f.tag.s/2, c = tagCentre(f);
  const p = (su,sv)=>[0,1,2].map(k=>c[k]+su*a*f.U[k]+sv*a*f.V[k]);
  return [p(-1,1), p(1,1), p(1,-1), p(-1,-1)];
}
FACES.forEach(f=>{ f.corners = tagCorners3D(f); });

// 3x3 matrices stored row-major as arrays of 9
const matMul = (A,B)=>{const C=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[i*3+j]=A[i*3]*B[j]+A[i*3+1]*B[3+j]+A[i*3+2]*B[6+j];return C;};
const matVec = (A,v)=>[A[0]*v[0]+A[1]*v[1]+A[2]*v[2], A[3]*v[0]+A[4]*v[1]+A[5]*v[2], A[6]*v[0]+A[7]*v[1]+A[8]*v[2]];
const transpose = A=>[A[0],A[3],A[6],A[1],A[4],A[7],A[2],A[5],A[8]];
function rodrigues(w){
  const th = Math.hypot(w[0],w[1],w[2]);
  if (th < 1e-12) return [1,-w[2],w[1], w[2],1,-w[0], -w[1],w[0],1];
  const k=[w[0]/th,w[1]/th,w[2]/th], s=Math.sin(th), c=1-Math.cos(th);
  const K=[0,-k[2],k[1], k[2],0,-k[0], -k[1],k[0],0];
  const K2=matMul(K,K);
  return [0,1,2,3,4,5,6,7,8].map(i=>(i%4===0?1:0)+s*K[i]+c*K2[i]);
}
function solveLinear(A,b){ // Gaussian elimination with partial pivoting, A n×n (array of rows)
  const n=b.length, M=A.map((r,i)=>[...r,b[i]]);
  for(let c=0;c<n;c++){
    let p=c; for(let r=c+1;r<n;r++) if(Math.abs(M[r][c])>Math.abs(M[p][c])) p=r;
    if(Math.abs(M[p][c])<1e-14) return null;
    [M[c],M[p]]=[M[p],M[c]];
    for(let r=c+1;r<n;r++){const f=M[r][c]/M[c][c]; for(let k=c;k<=n;k++) M[r][k]-=f*M[c][k];}
  }
  const x=new Array(n);
  for(let r=n-1;r>=0;r--){let s=M[r][n]; for(let k=r+1;k<n;k++) s-=M[r][k]*x[k]; x[r]=s/M[r][r];}
  return x;
}
// Homography mapping plane points (x,y) -> image (u,v); 4 correspondences
function homography(src,dst){
  const A=[],b=[];
  for(let i=0;i<4;i++){
    const [x,y]=src[i],[u,v]=dst[i];
    A.push([x,y,1,0,0,0,-u*x,-u*y]); b.push(u);
    A.push([0,0,0,x,y,1,-v*x,-v*y]); b.push(v);
  }
  const h=solveLinear(A,b); if(!h) return null;
  return [...h,1];
}
function project(R,t,p,K){
  const X=matVec(R,p); const x=X[0]+t[0], y=X[1]+t[1], z=X[2]+t[2];
  return [K.fx*x/z+K.cx, K.fy*y/z+K.cy, z];
}
function residuals(R,t,obj,img,K){
  const r=new Float64Array(obj.length*2);
  for(let i=0;i<obj.length;i++){const q=project(R,t,obj[i],K); r[2*i]=q[0]-img[i][0]; r[2*i+1]=q[1]-img[i][1]; if(q[2]<=0){r[2*i]=r[2*i+1]=1e4;}}
  return r;
}
const sq = r=>{let s=0;for(const v of r)s+=v*v;return s;};
// Initial cube pose from one tag via planar homography (OpenCV camera frame: x right, y down, z forward)
function poseFromTag(face, imgCorners, K){
  const a=face.tag.s/2;
  const H=homography([[-a,a],[a,a],[a,-a],[-a,-a]], imgCorners); if(!H) return null;
  // Kinv * H
  const col=j=>[(H[j]-K.cx*H[6+j])/K.fx, (H[3+j]-K.cy*H[6+j])/K.fy, H[6+j]];
  let h1=col(0),h2=col(1),h3=col(2);
  let lam=(Math.hypot(...h1)+Math.hypot(...h2))/2; if(lam<1e-12) return null;
  if(h3[2]<0) lam=-lam;
  const r1=norm(h1);
  let r2=h2.map((v,i)=>v-dot(r1,h2)*r1[i]); r2=norm(r2);
  const r3=cross(r1,r2);
  const Rt=[r1[0],r2[0],r3[0], r1[1],r2[1],r3[1], r1[2],r2[2],r3[2]];
  const tt=h3.map(v=>v/lam);
  const Mt=[...face.U,...face.V,...face.N];       // rows = U,V,N  (M^T)
  const R=matMul(Rt,Mt);
  const RC=matVec(R,tagCentre(face));
  return {R, t:[tt[0]-RC[0],tt[1]-RC[1],tt[2]-RC[2]]};
}
// Levenberg–Marquardt over rotation (left-multiplied axis-angle) and translation
function refinePose(pose,obj,img,K,iters=10){
  let R=pose.R.slice(), t=pose.t.slice();
  let r=residuals(R,t,obj,img,K), e=sq(r), lambda=1e-3;
  const m=r.length;
  for(let it=0;it<iters;it++){
    const J=[];
    for(let k=0;k<6;k++){
      const eps=k<3?1e-6:1e-6*Math.max(1,Math.abs(t[2]));
      let R2=R,t2=t;
      if(k<3){const w=[0,0,0]; w[k]=eps; R2=matMul(rodrigues(w),R);} else {t2=t.slice(); t2[k-3]+=eps;}
      const r2=residuals(R2,t2,obj,img,K);
      J.push(Array.from(r2,(v,i)=>(v-r[i])/eps));
    }
    const JtJ=[...Array(6)].map(()=>new Array(6).fill(0)), Jtr=new Array(6).fill(0);
    for(let a=0;a<6;a++){for(let i=0;i<m;i++)Jtr[a]+=J[a][i]*r[i]; for(let b=a;b<6;b++){let s=0;for(let i=0;i<m;i++)s+=J[a][i]*J[b][i]; JtJ[a][b]=JtJ[b][a]=s;}}
    let improved=false;
    for(let tries=0;tries<6&&!improved;tries++){
      const A=JtJ.map((row,i)=>row.map((v,j)=>i===j?v*(1+lambda)+1e-9:v));
      const d=solveLinear(A,Jtr.map(v=>-v)); if(!d) break;
      const Rn=matMul(rodrigues([d[0],d[1],d[2]]),R), tn=[t[0]+d[3],t[1]+d[4],t[2]+d[5]];
      const rn=residuals(Rn,tn,obj,img,K), en=sq(rn);
      if(en<e){R=Rn;t=tn;r=rn;lambda=Math.max(lambda/10,1e-7);improved=e-en>1e-10*e;e=en;improved=true;}
      else lambda*=10;
    }
    if(!improved) break;
  }
  // re-orthonormalise R
  let c0=norm([R[0],R[3],R[6]]), c1=[R[1],R[4],R[7]];
  c1=norm(c1.map((v,i)=>v-dot(c0,c1)*c0[i])); const c2=cross(c0,c1);
  R=[c0[0],c1[0],c2[0], c0[1],c1[1],c2[1], c0[2],c1[2],c2[2]];
  return {R,t,rms:Math.sqrt(sq(residuals(R,t,obj,img,K))/(obj.length))};
}
// Solve the cube pose from all visible tags; tries each tag's homography and the previous pose as seeds.
export function solveCubePose(markers,K,prev){
  const obj=[],img=[];
  for(const m of markers){const f=FACES[m.id]; for(let i=0;i<4;i++){obj.push(f.corners[i]); img.push([m.corners[i].x,m.corners[i].y]);}}
  if(!obj.length) return null;
  const seeds=[];
  for(const m of markers){const s=poseFromTag(FACES[m.id],m.corners.map(c=>[c.x,c.y]),K); if(s) seeds.push(s);}
  if(prev) seeds.push(prev);
  let best=null;
  for(const s of seeds){
    const p=refinePose(s,obj,img,K);
    if(p.t[2]>0 && (!best||p.rms<best.rms)) best=p;
  }
  if(best) best.count=markers.length;
  return best;
}
// Sub-pixel corner refinement: fit a straight line to each outer edge of the black square
// (strongest gradient along the edge normal, parabolic peak) and intersect neighbouring lines.
function sampleBilinear(g,w,h,x,y){
  if(x<0||y<0||x>=w-1||y>=h-1) return -1;
  const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=y0*w+x0;
  return (g[i]*(1-fx)+g[i+1]*fx)*(1-fy)+(g[i+w]*(1-fx)+g[i+w+1]*fx)*fy;
}
export function refineCorners(img,corners){
  const g=img.data,w=img.width,h=img.height,lines=[];
  for(let e=0;e<4;e++){
    const a=corners[e],b=corners[(e+1)%4],dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);
    if(L<14) return corners;
    const nx=-dy/L,ny=dx/L,r=Math.min(5,Math.max(1.5,L*0.045)),step=0.5,nS=Math.min(28,Math.floor(L/2.5)),pts=[];
    for(let k=0;k<nS;k++){
      const t=0.12+0.76*k/(nS-1),px=a.x+dx*t,py=a.y+dy*t,vals=[];
      for(let s=-r;s<=r+1e-9;s+=step){const v=sampleBilinear(g,w,h,px+nx*s,py+ny*s); if(v<0){vals.length=0;break;} vals.push(v);}
      if(vals.length<7) continue;
      let best=0,bi=-1;
      for(let i=1;i<vals.length-1;i++){const gr=Math.abs(vals[i+1]-vals[i-1]); if(gr>best){best=gr;bi=i;}}
      if(bi<2||bi>vals.length-3||best<16) continue;
      const g0=Math.abs(vals[bi]-vals[bi-2]),g2=Math.abs(vals[bi+2]-vals[bi]),den=g0-2*best+g2;
      const off=den<0?Math.max(-0.5,Math.min(0.5,0.5*(g0-g2)/den)):0;
      const s=-r+(bi+off)*step; pts.push([px+nx*s,py+ny*s]);
    }
    if(pts.length<5) return corners;
    let mx=0,my=0; for(const p of pts){mx+=p[0];my+=p[1];} mx/=pts.length; my/=pts.length;
    let sxx=0,sxy=0,syy=0; for(const p of pts){const X=p[0]-mx,Y=p[1]-my; sxx+=X*X; sxy+=X*Y; syy+=Y*Y;}
    const th=0.5*Math.atan2(2*sxy,sxx-syy); lines.push({mx,my,dx:Math.cos(th),dy:Math.sin(th)});
  }
  const out=[];
  for(let i=0;i<4;i++){
    const l1=lines[(i+3)%4],l2=lines[i],det=l2.dx*l1.dy-l1.dx*l2.dy;
    if(Math.abs(det)<1e-6) return corners;
    const bx=l2.mx-l1.mx,by=l2.my-l1.my,t=(l2.dx*by-l2.dy*bx)/det;
    const p={x:l1.mx+l1.dx*t+0.5,y:l1.my+l1.dy*t+0.5};   // +0.5: pixel centres -> canvas coordinates
    if(Math.hypot(p.x-corners[i].x,p.y-corners[i].y)>3.5) return corners;
    out.push(p);
  }
  return out;
}
