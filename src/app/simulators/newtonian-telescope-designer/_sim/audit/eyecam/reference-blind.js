// Blind reference, derived before opening code/.
// Crumey 2014 (arXiv 1405.4209): m=-2.5log J-13.99 ; mu=-2.5log B+12.58 ; Eq23/26 R ; Eq35/37 Cinf ; Eq47 q=0.6 ; Eq50 B<=1e-5 absolute ; Eq66-69 telescope
// Photon zero point V=0: 3640 Jy (Bessell 1979) *1.51e7/5500A = 999 ph/s/cm2/A
const P0 = 3640*1.51e7/5500/1e4, AS=Math.PI/648000, AM=AS*60, B0=1e-5;
const lum=mu=>10**(-0.4*(mu-12.58));
const R=B=>{B=Math.max(B,B0);return (6.505e-4*B**-.25-8.461e-4)**2;};
const cInf=B=>{B=Math.max(B,B0);return 7.633e-3*B**-.25-7.174e-3;};
const ricco=B=>R(B)/cInf(B);
// below B0 the threshold is absolute (dB = C(B0)*B0): contrast relative to true B is C(B0)*B0/B
const threshold=(B,A,phi=1)=>phi*((R(B)/A)**.6+cInf(B)**.6)**(5/3)*Math.max(1,B0/B);
const eyeBackground=(sky,exit,pupil,through)=>lum(sky)*(Math.min(exit,pupil)/pupil)**2*through;
const starLimit=(D,exit,pupil,sky,through,phi)=>{const B=eyeBackground(sky,exit,pupil,through);
  const Be=Math.max(B,B0); const J=phi*R(Be)*Be; // lux at the eye pupil
  const gain=(D/Math.max(exit,pupil))**2*through; return -2.5*Math.log10(J/gain)-13.99;};
const area=(w,h)=>Math.PI/4*w*h*AM*AM;
const visibility=(o,mag,exit,pupil,sky,through,phi)=>{
  const sb=o.mag+2.5*Math.log10(Math.PI/4*o.w*o.h*3600);
  const C=10**(-0.4*(sb-sky)); const B=eyeBackground(sky,exit,pupil,through);
  return C/threshold(B,area(o.w,o.h)*mag*mag,phi);};
const eyepiece=(D,N,ep,k=1)=>{const F=D*N*k,mag=F/ep.f;return {mag,exit:D/mag,F,N:N*k,
  tfov:ep.stop?2*Math.atan(ep.stop/2/F):ep.afov/mag};}; // stop version in rad
const camera=(D,N,c,k=1)=>{const F=D*N*k;return {F,N:N*k,scale:c.px/1000/F/AS,w:2*Math.atan(c.w/2/F),h:2*Math.atan(c.h/2/F),
  diag:Math.hypot(c.w,c.h),nx:c.w*1000/c.px,ny:c.h*1000/c.px};};
const rate=(D,cam,scale,sb,through,clear,band)=>P0*Math.PI/4*(D/10)**2*clear*through*cam.qe*(band??(cam.mono?3000:900))*scale**2*10**(-0.4*sb);
const subExposure=(rn,r)=>rn*rn/((1.05**2-1)*r);
const drift=dec=>15.041067*Math.cos(dec*Math.PI/180);
const stackValue=(rn,r,t)=>1/Math.sqrt(1+rn*rn/(r*t)); // share of ideal SNR; squared = share of exposure time
// matched filter: Gaussian FWHM blur, smeared over a trail
const erf=x=>{const n=400,h=x/n;let s=0;for(let i=0;i<n;i++)s+=Math.exp(-(((i+.5)*h)**2));return 2/Math.sqrt(Math.PI)*s*h;};
const neffArea=(blur,L)=>{const s=blur/2.354820045; // arcsec^2
  const y=1/(2*s*Math.sqrt(Math.PI)); if(L<1e-6)return 4*Math.PI*s*s;
  const u=L/(2*s); const x=2/(L*L)*(L/2*erf(u)-s/Math.sqrt(Math.PI)*(1-Math.exp(-u*u)));return 1/(x*y);};
const shotLimit=({blur,trail,scale,skyRate,rate22,rn,sub},src=false)=>{
  const n=Math.max(1,neffArea(blur,trail)/scale**2), v=n*(skyRate*sub+rn*rn);
  const S=src?(49+Math.sqrt(49*49+4*49*v))/2:7*Math.sqrt(v);
  return 22-2.5*Math.log10(S/sub/(rate22/scale**2));};
module.exports={P0,lum,R,cInf,ricco,threshold,eyeBackground,starLimit,visibility,eyepiece,camera,rate,subExposure,drift,stackValue,neffArea,shotLimit,AS,AM};
