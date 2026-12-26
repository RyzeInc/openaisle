"use client";

/* eslint-disable react/jsx-key -- parts are looked up from arrays by index, never rendered as lists */

import * as React from "react";

import { BARE_LOOK, BEAN_BACKGROUNDS, BEAN_SKINS, BEAN_SWATCHES, type BeanDye, type BeanLook } from "@/lib/beanAvatar";

import { BeanBackdrop } from "./BeanBackdrop";

/**
 * The Bean avatar artwork: geometry, layer order, recoloring and the automatic
 * adjustments between items (hair under hats, tops tucked into bottoms).
 *
 * Ported from the Bean Avatar Studio handoff. Everything is drawn on one
 * 236 × 236 artboard, and each case number is an index into BEAN_PARTS.
 */

const K="#39251f",W="#fff7df",G="#ffcc5a",R="#e6534d",L="#5e9947",B="#40789a",N="none";
function tint(h:string,k:number){const t=parseInt(h.slice(1),16);return "#"+[16,8,0].map(n=>{const x=(t>>n)&255;return Math.round(x+(k<0?x:255-x)*k).toString(16).padStart(2,"0")}).join("")}
const opacityOf=(v:string)=>/^#[a-f0-9]{8}$/i.test(v)?parseInt(v.slice(-2),16)/255:undefined;
const pigment=(v:string)=>opacityOf(v)===undefined?v:v.slice(0,7);

const palette = {
  Moss:  ["#98ac5e","#5f8246","#436038","#26391e","#192914","#779555","#607e3f","#314e28"],
  Denim: ["#99c9de","#5083ab","#30557e","#162f49","#10233c","#82bade","#43769c","#25466f"],
  Clay:  ["#ffa47c","#c66345","#983c2e","#6d2826","#49211f","#ee9770","#c25a47","#8f3429"],
  Plum:  ["#ceabc8","#996295","#733967","#4c2448","#38213b","#ceabc8","#91548a","#622957"],
};
export interface BeanAvatarProps {
  look?: BeanLook;
  /** Position in BEAN_BACKGROUNDS. Defaults to none. */
  background?: number;
  /** SVG viewBox, for close-ups of one part. */
  view?: string;
  size?: number | string;
  label?: string;
  className?: string;
  /** Paper texture. It is invisible at small sizes and is most of the markup. */
  grain?: boolean;
}

export function BeanAvatar({
  look = BARE_LOOK,
  background = 0,
  view = "0 0 236 236",
  size = "100%",
  label = "Bean avatar",
  className,
  grain: textured = true,
}: BeanAvatarProps) {
 
  const ns = "bean-"+React.useId().replace(/[^a-zA-Z0-9_-]/g,"")+"-";
  const paint = (id:string) => "url(#"+ns+id+")";

 const c=(key:BeanDye)=>BEAN_SWATCHES[look.dyes[key]].hex;
 const skin=BEAN_SKINS[look.body];
 const colors=Object.values(palette)[look.dyes.top]??[.38,0,-.21,-.48,-.62,.25,-.06,-.34].map(k=>tint(c("top"),k))
 
// Each avatar has its own materials. Only gradients used by visible elements are kept.
 const shaders=new Map<string,React.ReactNode>();
 const wash=(v:string,mode="satin")=>{
   if(!/^#[0-9a-f]{6}$/i.test(v))return v;
   const key=mode+v.slice(1);
   if(!shaders.has(key)){
     const colors=mode==="gold"?["#8f501e","#ffe59b","#fff5c0","#cd933a","#8f501c","#ebba68"]:
       mode==="glass"?["#e1fff5","#b2e1da","#597c85","#405065","#f1efbe"]:
       mode==="cloth"?[.43,.14,-.02,-.25,-.48,-.61,-.31].map(q=>tint(v,q)):
       mode==="band"?[.36,.05,-.14,-.44,-.23].map(q=>tint(v,q)):
       mode==="silk"?[.45,.18,-.08,-.35,-.52,-.25].map(q=>tint(v,q)):
       [.36,.09,-.05,-.28,-.54,-.31].map(q=>tint(v,q));
     const stops=colors.map((q,i)=><stop key={i} offset={(mode==="cloth"?[0,.27,.46,.66,.85,.96,1]:mode==="satin"||mode==="silk"?[0,.34,.56,.78,.955,1]:colors.map((_,j)=>j/(colors.length-1)))[i]} stopColor={q}/>);
     shaders.set(key,mode==="gold"||mode==="glass"||mode==="band"?
       <linearGradient key={key} id={ns+key} x1=".1" x2=".64" y1="0" y2="1">{stops}</linearGradient>:
       <radialGradient key={key} id={ns+key} cx=".42" cy={mode==="cloth"?".32":".39"} fx=".21" fy=".18" r={mode==="cloth"?".74":".7"}>{stops}</radialGradient>);
   }
   return paint(key)
 };
 const coat=(f:string)=>f===G?wash(G,"gold"):f===K?wash("#352115"):wash(f);
 const P=(d:string,f=K,s=N,w=1.45)=><path d={d} fill={coat(pigment(f))} fillOpacity={opacityOf(f)} stroke={pigment(s)} strokeOpacity={opacityOf(s)} strokeWidth={w}/>;
 const line=(d:string,s=K,w=1.5)=>P(d,N,s,w);
 const E=(x:number,y:number,a:number,b:number,f=K,s=N,w=1.3)=><ellipse cx={x} cy={y} rx={a} ry={b} fill={coat(pigment(f))} fillOpacity={opacityOf(f)} stroke={pigment(s)} strokeOpacity={opacityOf(s)} strokeWidth={w}/>;
 const box=(x:number,y:number,w:number,h:number,r:number,f:string,s=K,sw=1.35)=><rect x={x} y={y} width={w} height={h} rx={r} fill={coat(pigment(f))} fillOpacity={opacityOf(f)} stroke={pigment(s)} strokeOpacity={opacityOf(s)} strokeWidth={sw}/>;
 const sepia="#30190866",fog="#fffbdf78";
 const shine=(d:string,w=1.1)=>line(d,fog,w);
 const fold=(d:string,f="#24150655")=><path d={d} fill={pigment(f)} fillOpacity={opacityOf(f)}/>;
 const sew=(d:string,color="#ffe0a7",w=.63)=><path d={d} stroke={color} strokeOpacity=".73" strokeWidth={w} fill="none" strokeDasharray="1.35 1.88"/>;
 const hem=(d:string,w=2)=><>{line(d,sepia,w)}<g transform="translate(0 -1)">{shine(d,w*.54)}</g></>;
 const shade=(x:number,y:number,w:number,h:number,o=.7,r=0)=><ellipse transform={"translate("+x+" "+y+") rotate("+r+") scale("+w+" "+h+")"} rx="1" ry="1" fill={paint("soft")} opacity={o}/>;
 const grain=(d:string)=>textured?<path d={d} fill={paint("grain")} opacity=".92"/>:null;
 const textile=(d:string,h:string,stroke=K,w=1.45)=><>{P(d,wash(h,"cloth"),stroke,w)}{grain(d)}</>;
 const stud=(x:number,y:number,r=2.4)=><>{shade(x+.4,y+1,r*1.65,r*1.7)}{E(x,y,r,r*1.08,G,"#65411c",.85)}{E(x-.3*r,y-.38*r,.33*r,.21*r,"#fffbd8")}{E(x+.13*r,y+.12*r,.26*r,.25*r,"#976931")}</>;
 const sprig=<>{P("M-1 4Q-11 1 -8 -10Q1 -9 1 1Q4 -7 13 -8Q13 3 1 5L-3 8Z","#7da448","#36431c",1.15)}{line("M-6 -6L0 4L10 -5","#3e5525",.9)}{shine("M-7 -8Q-4 -7 -2 -4M4 -2L10 -6",.85)}</>;
 const emblem=(x:number,y:number,z=1)=>at(x,y,<>{E(0,0,10,10,"#ffe9ab","#65411c",1)}{E(0,0,8.5,8.5,N,"#967138",.68)}{at(-1,1,sprig,0,.62)}</>,0,z);
 const pinstripe=(d:string,w=2)=> <>{line(d,"#3c291969",w+1)}{line(d,wash(G,"gold"),w)}{shine(d,.45)}</>;
 const paintStroke=(d:string,v:string,w:number)=><>{line(d,tint(v,-.63),w+2)}{line(d,wash(v,"band"),w)}<g transform="translate(-.8 -.8)">{line(d,"#fff7c658",.85)}</g></>;


const at=(x:number,y:number,art:React.ReactNode,r=0,z=1)=><g transform={"translate("+x+" "+y+") rotate("+r+") scale("+z+")"}>{art}</g>;
const rep=(n:number,fn:(i:number)=>React.ReactNode)=>Array.from({length:n},(_,i)=><g key={i}>{fn(i)}</g>);
const heart="M0 9C-18 -3 -6 -13 0 -6C6 -13 18 -3 0 9Z",star="M0 -10L3 -3L10 -3L5 2L7 9L0 5L-7 9L-5 2L-10 -3L-3 -3Z";
const leaf=<>{P("M0 3Q-5 -10 14 -11Q14 2 0 3",L,K,1.2)}{line("M0 3L9 -6","#244128",1)}{shine("M0 -2Q2 -8 11 -10",.92)}</>;
const flower=<>{rep(8,i=>at(0,0,E(0,-8,4,7,G,"#8f491a",.85),i*45))}{E(0,0,6,6,"#904920",K)}{rep(6,i=>at(0,0,E(3,0,.69,.72,G),i*60))}</>;
function skinPattern(n:number){
 const detail=["","#fff9cf","#4d372a","#35418a","#ffca91","#4f1745","#fff3b6","#fff6ff","#577627","#fffbd3","#ae693f"][n]!;
 if(!n)return null;
 return <g opacity={n===10?.9:.72}>
 {n===10?<>{P("M61 37L109 37Q97 46 97 63C96 83 76 74 72 90Q50 102 61 37Z",detail)}{P("M145 44Q130 79 154 80Q162 93 178 94L177 39Z",K)}{P("M55 146Q89 149 86 168Q104 182 95 212H48Z",K)}{E(148,172,24,27,detail)}</>:
 rep(38,i=>{const x=62+(i*67+Math.sin(i)*19+32)%112,y=51+(i*47)%151;if(y>80&&y<130&&x<148)return null;
 return at(x,y,<>{E(0,1,2,2.3,"#33171038")}{[null,E(0,0,1.4,3,detail),box(-2,-3,5,6,1,detail,N),E(0,0,4,4,detail),line("M-5 2Q0 -3 5 1",detail,2),E(0,0,1.5,2.5,detail),E(0,0,2,2,detail),P(star,detail),P("M0 3Q-5 -3 0 -5Q5 -3 0 3",detail),P(star,detail)][n]}{shine("M-1 -1L0 -2",.78)}</>,i*31,(n===7||n===9?.44:.88)*(.82+.19*Math.sin(i)))})}</g>
}
function eyes(n:number){
 return rep(2,i=>at(i?129:84,i?100:99,<>{[
 null,i?<>{E(0,0,6.6,9)}{E(-2,-4,2,2,W)}</>:line("M-8 2Q-1 -5 7 1",K,3),
 line("M-8 2Q0 -10 8 2",K,3.2),P(star,G,K,1.5),P(heart,R,"#912a35"),<>{line("M-8 0Q0 8 8 0M-6 2L-9 5M-3 4L-4 7",K,2)}</>,
 <>{E(0,0,i?8:10,10,W,K)}{E(-2,-1,4.7,6)}{E(-3,-3,1.6,1.6,W)}</>,
 <>{E(0,1,5.8,7)}{E(-2,0,1.5,1.5,W)}{line(i?"M-8 -4L8 -10":"M-8 -10L8 -4",K,3)}</>,
 <>{E(0,0,8,10,"#31415c",K)}{E(0,5,5.7,3.5,"#84c6dc")}{E(-2,-4,3.8,3.6,W)}{E(4,-1,1.7,1.8,W)}</>,
 <>{E(0,0,7.6,10,"#4c2c40")}{at(-1,-2,P("M0 -7Q0 0 6 0Q0 0 0 7Q0 0 -6 0Q0 0 0 -7",W))}{E(3,5,1.7,1.7,W)}</>,
 <>{E(0,0,8,8,"#654332",K)}{E(0,0,6.3,6.3,N,"#b58d62",.8)}{rep(4,j=>at(0,0,E(-2.7,2.7,1.2,1.2,K),90*j))}{line("M-3 -3L3 3M3 -3L-3 3",W,2)}</>][n]}{[3,4,10].includes(n)&&E(-3,-4,1.3,1.1,W)}{[1,2,5].includes(n)&&(!i||n!==1)&&shine(n===5?"M-6 4Q0 9 6 4":"M-6 4Q0 -2 6 4",1)}</>))
}
function mouth(n:number){
 return at(106,116,<>{[null,
 line("M-10 -3Q0 9 10 -3",K,2.7),
 <>{P("M-13 -5Q0 -3 13 -5C11 13 -11 13 -13 -5",K)}{E(0,4,6,2.7,"#ff9080")}</>,
 <>{E(0,0,5.4,6.3,K)}{E(0,3.7,2.8,1.7,"#ed8774")}</>,line("M-8 1Q3 6 10 -4",K,2.6),line("M-8 3Q-1 -5 8 3",K,2.5),
 <>{P("M-11 -3Q0 2 11 -3Q2 10 -11 -3")}{P("M-1 1Q3 0 8 -1Q8 10 2 6Z","#ff8190",K,1.3)}</>,
 line("M-3 -5Q8 -2 1 0Q8 3 -4 5",K,2.4),line("M-11 -2Q-7 7 0 0Q6 7 11 -2",K,2.7),
 P("M-13 -5Q0 -2 13 -5Q1 14 -13 -5",W,K,2),
 <>{E(-2,0,3.7,3.2)}{line("M6 0L12 0M6 -4L10 -7",K,1.8)}</>][n]}{[1,2,3,4,6,8,9].includes(n)&&shine(n===3?"M-3 6Q0 8 3 6":n===2||n===6||n===9?"M-6 7Q0 10 6 7":"M-5 4Q0 7 5 4",1.16)}</>)
}
function details(n:number){
 if(n===3)return at(106,104,<>{box(-9,-3.6,18,7.2,3,"#dfa172","#8d5438",1)}{box(-3,-3.6,6,7.2,1,"#ffdda5",N)}{rep(4,i=>E(i%2?6:-6,i<2?-1:1,.54,.54,K))}</>,-8);
 if(n===10)return at(144,114,<>{P(heart,R,"#832e24",1)}{shine("M-6 -4L-4 -5",1.6)}</>,-18,.56);
 return rep(2,i=>at(i?144:74,115,[
 null,<>{E(0,0,1.5,1.3,"#a55633")}{E(-4,-3,1.3,1.2,"#ae6635")}{E(4,-2,1.3,1.2,"#a55633")}{E(3,3,1,1,"#8d462c")}</>,
 <g opacity=".55">{E(0,0,8.6,4.6,"#f87577")}{line("M-4 0L-3 -2M0 0L1 -2",W,1)}</g>,null,
 at(i?27:-11,-5,<>{E(0,0,5,8,N,K,4)}{E(0,0,5,8,N,wash(G,"gold"),2.5)}{stud(0,-8,1.85)}</>),
 at(0,0,P(star,"#ffcc49","#a76029",1),16,.67),
 at(0,0,line("M-6 -2L5 1M-6 2L3 5","#ad5033",2),i?-30:0),
 at(i?28:-12,-4,<>{stud(0,-7,2.5)}{line("M0 -6V1",G,2)}{E(0,3,4.5,5,W,"#8f6537")}</>),
 at(i?-4:3,1,line("M-11 0L11 -3M-10 3L10 5",K,1.3),i?0:180),
 at(0,0,flower,0,.48)][n]))
}
function facial(n:number,h:string){
 if(!n)return null
 const dark=tint(h,-.64),hi=tint(h,.36);
 const fur=(d:string,x:number,y:number,width:number,height:number)=><>
 <g transform="translate(.5 1.7)" opacity=".34">{P(d,"#472611")}</g>
 {textile(d,h,dark,1.05)}
 <clipPath id={ns+"beard"}><path d={d}/></clipPath>
 <g clipPath={paint("beard")}>{rep(27,i=>{
 const xx=x+width*(i/26), dir=width*(i/26-.5);
 return <g opacity={i%2?.5:.65}>{line("M"+xx+" "+(y+Math.sin(i*2)*4)+"q"+(-dir*.23)+" 4 "+(-dir*.43)+" "+height,i%2?hi:dark,i%3?.61:1.3)}</g>})}</g>
 </>;
 const handle="M0 -6C-5 -13 -11 -5 -17 -8Q-16 -2 -10 -3Q-7 -3 0 -6C10 -1 16 -3 17 -8Q13 -5 9 -8Q4 -11 0 -6Z";
 const d=[N,N,"M-16 1Q-11 11 0 9Q13 10 16 1L14 12Q10 20 0 18Q-12 19 -14 12Z",
 "M-34 -7Q-27 7 -16 6Q0 13 15 6Q27 8 34 -8Q36 10 23 16L19 15Q12 21 3 20L0 22L-6 20Q-18 19 -22 15L-25 16Q-36 10 -34 -7Z",
 "M-33 -8C-27 16 24 18 34 -9Q36 1 26 10Q5 25 -21 13Q-34 7 -33 -8Z",handle,
 "M-32 -7Q-26 9 -14 7Q0 13 14 7Q28 9 32 -7Q35 5 30 13L28 11Q26 18 18 21L18 17Q12 25 2 29L-2 25L-9 26Q-28 21 -31 8L-33 10Q-35 1 -32 -7Z",
 "M-7 8Q0 10 7 8Q5 15 0 17Q-5 16 -7 8Z",
 "M-42 -31Q-45 -12 -39 1L-33 4Q-37 -10 -35 -31ZM54 -32Q59 -17 53 0L44 4Q48 -11 46 -28Z",
 "M-17 -3Q-11 -13 0 -9Q13 -12 17 -3Q8 -3 0 -6Q-9 -3 -17 -3Z",
 "M-16 -4Q-6 -13 0 -7Q6 -13 16 -4L0 -6ZM-10 8Q0 12 10 8Q8 17 0 21Q-8 17 -10 8Z"][n]
 return at(106,116,n===1?<g opacity=".78">{rep(38,i=>at((i%19)*2.6-23,(i>18?11:8)-Math.pow(i%19-9,2)*.048+Math.sin(i)*1.2,line("M0 0L-.5 1.4",h,1.1),i*2-20))}</g>:
 <>{fur(d,n===8?-46:-36,-10,n===8?110:72,38)}
 {n===5&&shine("M-15 -7Q-9 -6 -7 -9M2 -7Q6 -11 11 -8")}
 {n===8&&<>{line("M-42 -19L-40 -6M51 -22L50 -8",hi,.82)}</>}</>)
}

function hairstyle(n:number,h:string,shade:string,back:boolean,hat:number){
 if(!n)return null;
 const hi=tint(h,.35),s=tint(h,-.64),mass=(d:string)=><>{textile(d,h,s,1.56)}<clipPath id={ns+(back?"long":"fringe")}><path d={d}/></clipPath><g clipPath={paint(back?"long":"fringe")}>{rep(23,i=>{
 const x=41+i*7;const sweep=n===1||n===9||n===7;
 return <g opacity={i%3?.38:.69}>{line(sweep?"M"+x+" 24q12 21 -12 34t-13 44":"M115 35Q"+x+" 40 "+x+" 87t3 84",i%2?hi:s,i%3?.72:1.2)}</g>})}</g></>
 const curl=(x:number,y:number,r:number)=><>{E(x,y,r,r,shade,s,1)}{at(x,y,<>{line("M-7 2Q-7 -6 1 -7Q6 -7 6 -2",hi,1.1)}{line("M8 -1Q8 7 2 7Q-4 7 -3 3",s,.88)}{shine("M-6 -3L-3 -6")}</>,x*2,r/10)}</>
 if(back){
 if([5,10].includes(n))return <>{mass(n===5?"M50 106Q46 38 114 36Q188 32 186 110Q145 137 50 106Z":"M43 151Q36 31 114 33Q207 33 197 158Q122 180 43 151")}{n===10&&rep(14,i=>curl((i%2?184:55)+Math.sin(i)*5,72+Math.floor(i/2)*13,16))}</>
 if([4,6].includes(n))return rep(2,j=>rep(n===4?1:3,k=>rep(8,i=>at((j?165:67)+(j?1:-1)*(k*4+i*1.35+Math.min(6,i*3)),71+i*8-k*3,<>{E(0,0,6,8,i===7?G:shade,s,1)}{line("M-3 -1L1 2",hi,1.1)}</>,n===4?(i%2?-38:38):0))))
 if(n===3&&(!hat||hat===9||hat===11))return <>{rep(2,i=>rep(9,j=>curl((i?166:70)+15*Math.cos(.7*j),44+14*Math.sin(.7*j),13)))}{curl(70,44,18)}{curl(166,44,18)}</>
 if(n===9&&(!hat||hat===9||hat===11))return <>{curl(121,33,24)}{line("M101 48Q117 39 142 46",G,5)}</>
 return null
 }
 const fringe="M62 91C60 58 76 35 117 36C155 35 176 59 174 92Q157 67 120 68Q90 63 62 91Z"
 const waves=()=> <>{mass("M63 94Q58 42 103 41Q150 16 171 85Q149 78 141 59Q111 84 86 77Q72 78 63 94Z")}{line("M82 60Q97 47 125 44M96 67Q121 66 141 48",hi,2)}</>
 const curls=()=> <>{mass(fringe)}{rep(17,i=>curl(68+i*6.15,72-24*Math.sin(i*.195)+(i%2)*7,10))}</>
 if(hat&&![9,11].includes(hat)){
 const brim=["","Q111 61 62 94Z","Q111 67 62 94Z","Q134 74 118 73Q80 70 62 94Z","Q108 65 62 94Z","L159 108L147 76L88 79L69 105L59 105Z","Q111 61 62 94Z","L145 73L137 82L111 70L92 79L77 76L62 94Z","L146 82L125 80L120 74L115 81L75 82L62 94Z","Q147 64 128 78Q102 85 62 94Z","Q111 63 62 94Z"][n]
 return <>{mass("M62 94Q63 59 91 54L141 54Q174 65 174 94"+brim)}{[2,6,10].includes(n)&&rep(9,i=>curl(69+i*12,72+2*Math.sin(i*2.4),n===6?6.8:8.6))}</>
 }
 const items=[null,waves(),curls(),<>{mass(fringe)}{hem("M116 39Q111 48 113 65",1.4)}</>,
 <>{mass(fringe)}<g clipPath={paint("fringe")}>{rep(12,i=>line("M114 39Q"+(71+i*8)+" 42 "+(65+i*9)+" 85",hi,.96))}</g></>,
 mass("M52 108Q50 39 108 36Q176 28 182 111L156 105L146 71L99 77L92 67L91 77L71 77L67 108Z"),
 <>{mass(fringe)}{rep(11,i=>at(68+i*9.8,66-Math.sin(i*.313)*11,<>{E(0,0,6.8,16,shade,s,1)}{shine("M-4 2Q-5 -8 0 -12")}{line("M-3 9Q1 5 4 6",s,.76)}</>,23-i*4.3))}</>,
 <>{mass("M64 89Q65 67 54 52L79 59Q79 38 72 29L102 44Q101 27 110 14Q114 34 126 43Q143 32 151 24L150 49Q167 48 178 39Q169 58 168 87Q149 72 139 64L111 73L95 64Z")}{line("M88 47L101 60M116 39L115 61M156 59L164 54",hi,2)}</>,
 mass("M63 94Q58 35 115 37Q174 34 175 94L152 77H131L124 61L121 77H98L95 69L92 77H71Z"),waves(),
 <>{mass(fringe)}{rep(8,i=>curl(68+i*13,73-20*Math.sin(.45*i),12))}</>][n];return items
}
function hats(n:number,c:string,h:string){
 if(n<2)return null
 const edge=tint(c,-.63),hi=tint(c,.38),lo=tint(c,-.27),cloth=(d:string,v=c)=>textile(d,v,tint(v,-.63),1.55);
 const cap="M62 70C66 38 85 25 116 26C152 26 166 46 172 76Q124 55 62 70Z";
 const bill="M62 62Q111 50 170 67L174 81C138 70 111 69 78 76Q38 84 39 78Q41 73 62 62Z";
 const band="M63 58C83 51 137 51 170 62L174 79Q119 64 61 75Z";
 const horn="M71 54C73 35 78 21 97 26Q116 32 135 26Q160 21 165 62Z";
 switch(n){
 case 2:return <>
 {cloth(cap)}{shine("M68 54Q78 31 110 28",1.85)}
 {["M113 28Q86 34 85 59","M116 28Q136 34 141 61","M123 28Q155 39 159 65"].map(d=><g key={d}>{hem(d,1.1)}<g transform="translate(2 0)">{sew(d,"#e8d7a0",.48)}</g></g>)}
 {E(116,26,6,3,lo,edge)}{shine("M112 25L116 24.7")}
 {rep(2,i=>stud(i?150:81,i?46:44,1.45))}
 {emblem(110,44,.97)}
 {P("M39 78Q42 86 64 83L69 70Z",lo,edge)}
 {cloth(bill)}{sew("M45 77Q84 56 166 76")}{shine("M44 76Q57 64 78 62Q110 55 142 63",1.56)}
 {fold("M117 60Q147 62 169 68L173 79Q151 72 143 71Z")}
 </>
 case 3:return <>{cloth("M66 67C37 66 37 21 71 28C81 3 111 6 120 21C133 2 165 10 166 31C196 22 204 64 168 72Z","#fff5d9")}
 {fold("M73 27Q61 28 55 39Q63 33 72 35Q80 27 79 23ZM120 21Q114 29 117 40Q119 23 134 16ZM166 31Q165 39 160 42Q171 32 180 35M48 50Q50 59 79 54L158 52Q191 59 191 40Q198 67 157 68L76 62Q51 65 48 50","#8c633b55")}
 {shine("M50 42Q53 31 66 31M79 25Q87 9 106 15M129 17Q145 6 158 23",2.7)}
 {rep(6,i=>at(70+i*17,55,<>{fold("M-3 -16Q-5 -1 1 5L5 4Z","#7b48254f")}{shine("M-4 -10Q-4 -4 0 2")}</>,(i-2)*11))}
 {cloth(band,"#fff8dc")}{paintStroke("M63 69Q117 60 172 73",c,2.8)}{sew("M66 60Q106 49 166 63","#98774b")}{emblem(147,65,.72)}
 </>
 case 4:return <>{rep(12,i=>E(116+12*Math.cos(i*.52),25+11*Math.sin(i*.52),6,6,c,edge,.65))}{E(116,24,13,13,hi)}
 {cloth(cap)}<clipPath id={ns+"ribs"}><path d={cap}/></clipPath><g clipPath={paint("ribs")}>{rep(12,i=>{const x=69+i*8.5;return hem("M"+(103+i*2.5)+" 30Q"+(x+.7*(x-115))+" 47 "+x+" 69",1.7)})}</g>
 {cloth("M60 60Q103 47 172 62Q178 72 174 83Q123 70 59 81Q55 73 60 60Z",lo)}
 {rep(25,i=>at(62+i*4.5,70-6*Math.sin(.128*i),line("M0 -8L0 8","#fff4cf44",1),(12-i)*.84))}
 {sew("M60 78Q112 66 173 80")}{box(95,57,24,15,2,"#e2ab69",edge)}{at(106,66,sprig,0,.66)}
 </>
 case 5:return <>{cloth("M68 62L81 33Q118 20 156 35L169 65Z")}{shine("M75 51L83 35Q110 26 136 32",2)}
 {hem("M98 31L94 57M142 32L146 60",1.1)}{stud(153,46,1.55)}{stud(147,45,1.55)}
 {paintStroke("M74 51Q111 43 162 55",lo,6)}
 {P("M44 81Q54 90 64 89L71 71L161 74L173 94Q187 93 194 85Q113 46 44 81Z",lo,edge)}
 {cloth("M71 55Q107 45 164 58L194 86C164 76 103 60 44 81Q57 65 71 55Z")}
 {rep(3,i=><g transform={"translate(0 "+i*3+")"}>{sew("M"+(65-i*4)+" 64Q118 49 "+(171+i*4)+" 68")}</g>)}
 {shine("M49 78Q66 56 85 55",1.6)}{at(95,47,sprig,-9,.8)}</>
 case 6:return <>{textile("M68 71L61 30L88 47L111 14L137 46L166 27L161 75Q117 60 68 71Z","#efaf32","#784317")}
 {P("M65 36L89 53L111 21L134 51L163 33L138 60L111 31L91 59Z","#fff19b")}
 {pinstripe("M69 65Q109 55 162 69",9)}{rep(3,i=>stud([61,111,166][i],[30,14,27][i],5))}
 {rep(5,i=>E(78+i*18,64-3*Math.sin(.8*i),2.7,3.4,c,edge,.85))}
 {P("M111 32L121 45L111 56L101 45Z",c,K)}{fold("M111 34V46L103 45Z","#fffbc595")}
 </>
 case 7:return <>{cloth(band)}{sew("M64 60Q106 50 168 64")}{pinstripe("M64 66Q117 56 170 71",2.7)}
 {P("M34 83Q41 90 66 84Q90 76 151 70Q87 52 34 83",lo,edge)}
 {cloth("M62 64Q99 54 155 71Q93 69 57 82Q29 92 34 81Q37 75 62 64Z")}{shine("M37 81Q56 64 98 64",1.8)}{sew("M45 82Q76 67 132 69")}{emblem(150,67,.82)}</>
 case 8:return <>{cloth("M59 80Q60 26 112 25Q171 20 176 83Q125 62 59 80Z","#e24748")}
 {rep(16,i=>at(74+(i%6)*15+3*(i%2)+(i>11?13:0),62-Math.floor(i/6)*12+Math.sin(i)*3,<>{E(0,0,2.1,3.2,"#91241f")}{E(-.3,.8,1.4,2.55,"#ffde82")}</>,(i%6-3)*5))}
 {rep(5,i=>at(115,30,leaf,-123+i*56,1.54))}{paintStroke("M114 29L120 12",L,4)}{shine("M67 59Q75 39 96 33",2.6)}{sew("M62 77Q112 60 173 79")}</>
 case 9:return <>{paintStroke("M63 87Q101 11 173 84",c,8)}{sew("M64 87Q101 11 173 84")}
 {at(140,47,<>{cloth("M-3 4L-19 28L-6 23L0 30L3 5L10 28L16 22L26 25L5 2Z",lo)}{cloth("M0 0C-29 -36 -39 -12 -33 10Q-28 27 0 0C30 24 37 9 31 -10Q28 -31 0 0Z")}{fold("M-28 -4L-3 0L-27 8Q-17 0 -28 -4M27 -9L3 0L26 3Q14 -2 27 -9")}{E(0,0,8,10,h,edge)}{shine("M-30 3Q-34 -19 -19 -13M13 -9Q29 -23 30 -7",1.7)}{stud(0,0,4)}</>,23)}</>
 case 10:return <>{cloth(horn,"#bf7c3c")}{fold("M83 32Q99 41 115 38T150 32Q142 46 116 45Q94 45 83 32")}{shine("M75 50Q78 25 94 28",1.8)}
 {paintStroke("M73 52Q115 47 163 56",c,9)}{sew("M74 54Q115 49 162 58")}
 {P("M34 52Q39 90 64 84L68 66L166 66L172 86Q193 90 201 54Q165 81 125 60Q78 84 34 52Z","#8d5729",K)}
 {cloth("M34 52Q53 70 76 61Q113 47 164 65Q182 71 201 54C185 96 146 72 112 71C86 69 49 96 34 52Z","#d89143")}
 {shine("M38 57Q56 72 77 62Q112 50 156 64",1.75)}{sew("M42 64Q55 81 85 71Q111 63 149 72Q181 82 193 66")}
 {at(110,55,P(star,G,K),0,1.11)}{stud(110,55,2.6)}</>
 case 11:return <>{shade(119,45,13,4)}{paintStroke("M118 46Q116 31 127 18",c,3.2)}{at(121,31,leaf,7,2.17)}{at(118,39,leaf,-98,1.97)}{E(136,22,2,3,"#ebffe7")}{shine("M99 19Q96 28 110 33",1.35)}</>
 }
}
function eyewear(n:number,c:string){
 if(n<2)return null
 const lens="#9eeafa24",dark="#253447f8",rim=wash(c,"band")
 if(n===6)return <>{E(129,100,14,14,lens,rim,3)}{shine("M119 93Q124 86 132 87")}{sew("M143 98Q164 126 143 146","#bf8631",2.6)}{stud(143,146,2)}</>
 if(n===7)return <>{paintStroke("M61 93L69 94M149 95L173 91",c,6)}{box(64,85,88,28,10,dark,rim,4)}{shine("M66 93Q69 85 78 86L141 86")}{line("M77 105L91 90M88 105L102 90M133 106L144 94","#8afcf4",3)}</>
 return <>{shade(108,109,49,9,.54)}{paintStroke("M61 94L69 97M98 98Q106 93 114 98M144 97L174 91",c,2)}
 {rep(2,i=>at(i?129:84,99+i,<>{[
 null,null,P("M-16 -7Q-13 -14 13 -10Q20 5 7 13Q-12 19 -16 -7Z",dark,G,2.4),
 box(-15,-11,30,23,4,lens,rim,3.6),
 <g transform={i?"scale(-1 1)":undefined}>{P("M-18 -14Q-8 -10 12 -8Q18 -2 10 9Q-16 18 -18 -14Z",lens,rim,3.6)}</g>,
 at(0,0,P(heart,"#ca3e6288",rim,2),0,1.53),null,null,
 P("M-14 0Q4 1 14 -2Q12 16 0 15Q-14 15 -14 0Z",lens,rim,2.5),
 at(0,0,P(star,"#4b286fdf",G,1.6),0,1.75),
 <>{box(-15,-11,30,23,9,lens,rim,3)}{line("M-17 -9L15 -9",c,5)}{E(-12,-9,1.4,1.4,G)}</>,
 E(0,0,14,14,dark,rim,2.5)][n]}{n!==8&&<>{line("M-10 -2L-6 -6M-7 -1L-5 -3","#ffffffa5",1.5)}{shine("M-10 -8Q-6 -10 1 -9",.9)}</>}{stud(i?14:-14,n===8?1:-3,1.14)}</>,0,1))}
 </>
}


// All garments share the waist, shoulder and cuff landmarks of the base.
function shirts(n:number,h:string,c:string,mask:string,hasBottom:boolean){
 if(n<2)return null;
 const edge=tint(c,-.63),light=tint(c,.38),shadow=tint(c,-.25);
 const panel=(d:string,col=c)=>textile(d,col,tint(col,-.64),1.3)
 const neck="M58 114C69 124 85 129 104 130C124 131 153 121 172 112Q177 112 180 115"
 const tuck=hasBottom&&look.bottom!==10;
 const hemline="M56 178Q105 197 181 175";
 const basic=neck+"Q184 125 184 173Q183 177 177 179Q113 198 59 181Q54 171 56 114Z";
 const placket=<>{line("M104 133Q100 154 103 187",edge,4)}{line("M104 133Q100 154 103 187",light,2)}{sew("M108 147L107 184")}{rep(4,i=>stud(103,144+i*11,1.85))}</>;
 const collar=<>{shade(105,136,45,11,.8)}{panel("M66 118Q73 113 79 121Q89 128 104 131L91 143Q72 137 66 118Z",light)}{panel("M104 131Q137 126 147 115Q157 114 159 119Q148 140 121 144Z",light)}{sew("M70 122Q76 135 91 141L101 132M108 132L122 142Q147 136 155 121")}</>;
 const pocket=(x:number,y:number)=>at(x,y,<>{shade(0,10,17,12)}{panel("M-13 -2Q0 0 13 -3L12 12Q0 20 -12 13Z")}{sew("M-11 3V11Q0 17 10 11V2")}{panel("M-14 -4Q1 -2 13 -5L14 1Q4 9 -14 3Z",tint(c,.14))}{stud(0,3,1.4)}</>,-5)
 if(n===2||n===7){
 const dress=n===7, cloth=dress?light:c;
 const bib=dress?"M71 131Q85 128 104 138Q119 130 143 133L151 159Q117 170 65 159Z":"M73 135Q103 140 136 136Q142 136 143 143Q144 162 163 161L168 190Q116 206 59 189L59 160Q66 155 68 141Q68 135 73 135Z";
 return <>
 <g clipPath={mask}>{shade(116,150,67,31)}{line("M57 157Q102 173 185 151",edge,9)}{line("M57 157Q102 173 185 151",cloth,6)}</g>

 {panel("M63 106Q63 118 82 140L72 145Q51 118 63 106Z",cloth)}
 {panel("M169 91Q169 113 129 139L141 145Q159 125 177 117Q176 102 169 91Z",cloth)}
 {shine("M62 112Q63 123 74 135M170 99Q168 117 133 139",1.2)}
 {sew("M61 116Q61 124 72 138M173 101Q171 116 139 141")}
 {fold("M177 116Q159 126 142 142Q166 119 174 107Z")}
 {dress&&!tuck&&<>{panel("M65 155Q107 168 157 154Q175 164 184 196Q176 203 163 202Q153 211 138 206Q123 214 105 207Q89 213 77 204Q60 206 52 197Q55 176 65 155Z")}
 {rep(6,i=>at(72+i*15,161+Math.sin(i*.64)*3,<>{fold("M0 0Q-2 30 -6 37L4 39Q-1 23 0 0")}{shine("M-2 8Q-4 32 -8 36")}{at(6,29,flower,0,.23)}</>,(2.5-i)*7))}
 {pinstripe("M55 194Q64 201 77 199Q90 208 105 202Q120 208 138 201Q152 205 163 197Q171 199 181 193",1.75)}</>}
 {dress&&tuck&&panel("M65 156L60 171Q114 184 165 170L151 154Z")}{panel(bib)}{shine(dress?"M73 132Q86 130 103 140":"M70 146Q70 136 75 137Q109 142 136 138")}
 {sew(dress?"M73 135Q88 132 104 142Q122 134 141 136":"M71 153L73 139Q103 144 139 140L142 153M62 186Q110 202 165 187")}
 {stud(76,141,2.8)}{stud(134,142,3)}
 {dress?<>{paintStroke("M64 157Q114 168 159 155",tint(c,-.3),6)}{at(104,161,flower,-7,.68)}</>:
 <>{fold("M64 163Q65 181 83 190Q65 187 64 163M152 165Q136 176 137 193L146 190Q140 178 152 165")}
 {shade(104,178,34,17)}{panel("M79 163Q104 167 131 163L130 181Q106 195 79 181Z",tint(c,.12))}
 {hem("M79 166Q104 170 131 166")}{sew("M82 170L82 180Q103 191 127 180L128 170")}{line("M118 166V184",edge,.9)}
 {at(103,153,sprig,0,.88)}{line("M121 167L124 156",G,2.6)}{stud(124,156,1.6)}</>}
 </>
 }
 return <>
 <g clipPath={mask}>{shade(115,133,67,13,.65)}
 {tuck?null:shade(115,183,73,12,.9)}{panel(basic)}
 {n===6&&<>{line("M52 143Q99 159 186 138M51 166Q122 181 185 161","#ffeecf",9)}{line("M55 149Q99 165 186 144M51 172Q122 187 185 167",shadow,1.1)}</>}
 {n===11&&<>{rep(6,i=>at(59+i*19,154+Math.sin(.7*i)*6,<>{P("M0 -10L10 0L0 10L-10 0Z",i%2?light:shadow)}{sew("M-9 -10L9 10M-9 10L9 -10",W,.97)}</>))}</>}
 {fold("M62 140Q64 165 97 176Q71 172 62 153Q70 174 81 181L60 176ZM154 130Q146 159 121 165Q145 165 154 149Q148 166 131 173Q153 169 161 154L173 183L184 178L177 120Z")}
 {shine("M61 133Q62 160 79 167M67 161Q74 170 86 173M132 168Q144 165 149 159",.89)}
 {n!==9&&<>{line(neck,edge,5)}{line(neck,light,3.1)}{sew("M61 121Q110 151 169 114")}</>}
 {!tuck&&<>{paintStroke(hemline,shadow,5)}{sew("M59 175Q108 192 169 175")}</>}
 {n===3&&<>{placket}{paintStroke(neck,shadow,7)}{line(neck,W,1.8)}{at(132,153,<>{P(star,G,edge,3)}{P(star,G,W,1.1)}{shine("M-8 -2H-2L0 -8")}</>,-10,1.08)}{hem("M74 157L84 171M143 158L131 173",3.2)}</>}
 {n===4&&<>{panel("M67 120Q90 133 116 132Q121 132 121 139L119 186L57 182Z",tint(c,.1))}{sew("M70 123Q88 135 116 135L116 182")}
 {rep(8,i=>stud(80+(i%2)*32,139+Math.floor(i/2)*11,2.05))}
 {panel("M67 115Q106 142 155 113L157 121Q110 151 66 123Z",light)}{line("M68 121Q106 146 155 119",edge,1.3)}{pocket(138,150)}</>}
 {n===5&&<>{shade(104,135,51,16)}{panel("M61 119Q53 100 81 115Q91 125 103 132Q138 121 145 111Q177 103 159 128Q146 138 105 141Q72 138 61 119Z",shadow)}{shine("M65 113Q75 112 86 122M112 133Q137 127 149 115",2)}
 {panel("M83 157Q105 160 125 157Q126 167 139 173L138 180Q105 186 70 178V172Q82 168 83 157Z")}{sew("M84 159Q104 162 123 159M72 174Q83 169 85 161M123 161Q128 171 136 173")}
 {rep(2,i=>at(95+i*18,136,<>{stud(0,0,2.2)}{line("M0 0Q-3 5 0 16",W,1.7)}{box(-1.2,14,2.5,4,1,G,edge,.5)}</>,i?-8:9))}</>}
 {n===6&&<>{panel("M98 131H111L109 153H97Z")}{stud(103,145)}{stud(103,151,1.5)}{collar}{emblem(135,152,.81)}</>}
 {n===8&&<>{placket}{collar}{pocket(78,158)}{pocket(136,159)}{pinstripe("M59 174Q113 187 174 171",1.7)}{shine("M66 137Q63 146 66 152M115 150L114 165",2.1)}</>}
 {n===9&&<>{panel("M71 119Q103 144 148 118L104 180Z","#fff3cf")}{P("M93 130H115L107 141L112 168L104 183L96 167L101 141Z","#b44833","#592423")}{shine("M97 132L111 133M102 144L99 164")}
 {shade(111,149,42,10,.6,-46)}{panel("M67 124L78 119L104 177L71 144L82 141Z",tint(c,.17))}{panel("M137 118L154 122L138 140L151 144L104 179Z",tint(c,.21))}{sew("M71 124L85 141L75 145L100 171M150 124L134 141L147 145L109 173")}
 {stud(104,177)}{P("M129 159L135 151L138 155L145 151L146 158",W)}{hem("M128 160L149 157",3)}</>}
 {n===10&&<>{at(106,157,<>{E(0,0,16,16,W,edge,1)}{E(0,0,14,14,N,c,1.3)}{E(-1,1,8,8,N,c,3.2)}{at(1,-4,sprig,0,.74)}</>)}</>}
 {n===11&&<>{panel("M67 119Q103 143 148 119L104 150Z",W)}{paintStroke("M70 119L104 148L144 120",shadow,6)}{line("M70 119L104 148L144 120",W,1.6)}{sew("M63 129L63 166M150 124Q143 146 154 164")}</>}
 {grain(basic)}
 </g></>
}
function sleeves(n:number,h:string,c:string,front:boolean,clip:string){
 if(![3,4,5,6,8,9,10].includes(n))return null;
 const full=![6,10].includes(n),cloth=n===3?"#f7e6c3":c,trim=n===3?c:tint(c,-.16);
 const cuff=front?(full?"M152 157Q170 169 194 156":"M152 137Q171 148 192 135"):(full?"M43 145Q52 155 68 153":"M44 133Q52 142 67 141")
 return <g clipPath={clip}>
 {textile(cuff+"V100H37Z",cloth,tint(c,-.52))}
 {front&&<>{fold(full?"M154 138Q165 156 181 151Q167 158 157 151L160 155Q177 161 183 155L163 169L151 159Z":"M155 129Q167 137 179 134Q166 142 154 135Z")}{shine("M161 130Q165 118 171 117",1.7)}{n===8&&emblem(174,138,.7)}</>}
 {paintStroke(cuff,trim,full?7:4)}
 {n===3||n===6?line(cuff,W,2):sew(cuff)}
 {n===4&&front&&stud(181,161,1.9)}
 </g>
}
function pants(n:number,h:string,c:string,mask:string){
 if(!n)return null;
 const edge=tint(c,-.64),hi=tint(c,.41),lo=tint(c,-.26),waist="M59 166C80 176 141 179 180 164",band="M59 171C80 181 141 184 180 169",stitch="M61 175C86 185 141 187 176 174";
 const belt=<>{paintStroke(band,n===5||n===10?"#8c5830":lo,n===10?11:8)}{sew(stitch)}
 {[75,132,155].map((x,i)=><g key={x}>{box(x,171-(i===2?3:0),5,13,1.5,c,edge,1)}{sew("M"+(x+2)+" 173v7")}</g>)}
 {n===5||n===10?<>{box(93,172,19,13,2,G,edge)}{box(96,175,13,7,1,"#694431",N)}{line("M105 178H111",G,2)}</>:stud(103,178)}</>
 if(n===10)return <>{belt}{at(142,178,<>{box(-12,-8,24,19,4,c,edge)}{P("M-12 -8H12V-1Q0 8 -12 0Z",hi,edge)}{stud(0,1)}</>,-6)}</>
 const skirt=[2,7,8,9].includes(n)
 const lower=skirt?"Q181 181 189 197Q182 206 166 204Q151 211 138 207Q121 214 105 208Q90 212 74 205Q59 205 51 198Q56 184 59 166Z":"C185 191 175 206 148 208Q117 211 105 206Q93 209 77 203Q54 198 59 166Z"
 const d=waist+lower;
 const trouser=!skirt&&<>
 {fold("M60 177Q70 194 97 193Q79 197 68 191L77 199Q62 195 60 177M107 206Q117 196 138 195Q118 199 116 207M178 173Q168 190 147 194Q164 196 178 182")}
 {shine("M65 185Q72 192 83 193M115 201L126 198")}
 {hem("M103 181Q102 194 106 205",1.65)}{sew("M111 183Q113 198 105 198M68 195Q81 204 101 203M112 205Q151 210 166 198")}
 {(n===1||n===5)&&<>{hem("M62 177Q68 190 87 182M123 182Q130 195 163 179",2.7)}{sew("M64 183Q74 194 89 184M123 185Q134 199 159 185")}{stud(86,183,1.35)}{stud(124,183,1.35)}</>}
 {n===3&&rep(2,i=>at(i?145:78,i?192:190,<>{shade(0,4,20,10)}{box(-13,-7,26,18,3,c,edge,1.2)}{sew("M-10 1V9H10V1")}{P("M-14 -7H14V-2Q0 5 -14 -1Z",hi,edge,1)}{stud(0,-2,1.7)}</>,i?-7:10))}
 {n===4&&<>{line("M62 173Q67 193 76 199M68 174Q73 193 82 201M157 174L150 205M163 172L156 203",W,2.8)}{at(137,193,P(star,G,edge),-8,.62)}</>}
 {n===6&&rep(6,i=>at(71+i*17,189+(i%2)*6,<>{E(0,0,4.7,5,"#ed702e",W,.86)}{at(0,-4,leaf,0,.41)}{shine("M-3 0L-2 -2",1)}</>,i*20-40))}
 </>
 return <>{textile(d,c,edge,1.55)}
 {trouser}
 {skirt&&<>
 {n===2&&<>{rep(10,i=>line("M"+(65+i*12)+" 177l"+(-6+i*1.32)+" 24","#ffeec769",5))}{line("M59 187Q113 201 182 184M56 196Q115 211 185 193","#fff3cd60",4)}</>}
 {n===8&&<>{rep(8,i=>line("M"+(65+i*15)+" 176l"+(i*1.8-6)+" 24","#2d231a88",6))}{line("M57 185Q117 200 183 185M57 195Q115 208 184 195","#2b172785",4)}{pinstripe("M56 191Q116 203 184 190",.86)}</>}
 {rep(7,i=>at(67+i*16,178+Math.sin(i*.48)*4,<>{fold("M0 0Q-2 15 -6 23L4 24Q0 16 0 0")}{shine("M-2 2L-7 20")}</>,(3-i)*6))}
 {n===7&&rep(8,i=>at(65+i*15,177+Math.sin(i*.48)*4,<>{P("M-3 -1Q-5 8 -12 21Q0 29 13 21Q6 11 4 -1",i%2?hi+"a4":"#fff9d88c",hi,.85)}{shine("M-4 10L-8 20")}{at(1,16,P(star,W),i*20,.24)}</>,(3-i)*5))}
 {n===9&&<>{textile("M64 170Q105 184 172 170Q163 197 112 209Q77 209 52 198Z",c,edge)}{pinstripe("M108 207Q151 196 165 174",2)}{at(86,192,sprig,7,.89)}</>}
 {sew("M55 197Q66 204 75 202Q90 209 105 205Q121 211 138 204Q152 209 167 201Q178 203 186 197")}
 </>}
 {grain(d)}{[4,6,7].includes(n)?<>{paintStroke(band,lo,7)}{sew(stitch)}</>:belt}
 {n===4&&<>{line("M92 187Q86 175 102 179Q115 172 114 186Q110 190 102 179Q86 191 92 187M101 180L96 192M102 180L110 193",W,1.65)}</>}
 {n===8&&at(79,184,<>{box(-9,-6,18,16,3,"#774426",K)}{sew("M-7 0Q0 8 7 0")}{stud(0,1,2)}</>,7)}
 </>
}
function shoes(n:number,h:string,c:string){
 if(n<2)return null;
 const dark=tint(c,-.68),rubber=[3,4,8].includes(n)?"#66452c":"#f6e5bd";
 return rep(2,i=>at(i?149:87,i?212:210,<g transform={i?"scale(-1 1)":undefined}>
 {n===7&&rep(2,k=><>{E(k*23-12,10,4.5,4.5,"#473747",K)}{stud(k*23-12,10,2.4)}</>)}
 {P("M-21 0Q-21 -6 -9 -9L-6 -17H14L17 -4Q23 10 0 10Q-20 10 -21 0Z",n===6?skin:c,dark)}
 {P("M-21 0Q-12 8 17 2L17 6Q6 13 -17 8Q-22 6 -21 0Z",rubber,dark,1.1)}
 {shine("M-18 -4Q-14 -8 -7 -7M-16 5Q-8 8 9 6")}
 {n===2&&<>{P("M-21 0Q-19 -8 -11 -7L-8 4Q-16 4 -21 0Z",W,dark,1)}{line("M-8 -5L0 -2M-4 -7L4 -4",W,1.65)}{hem("M7 -5L12 2")}</>}
 {n===3&&<>{line("M-12 -8Q0 0 17 -6",G,2.8)}{shine("M-15 -4L-10 -5",2)}{stud(11,-1,1.6)}</>}
 {n===4&&<>{paintStroke("M-12 -6L-6 3",c,4)}{box(-10,-4,8,5,1,G,dark,.85)}{sew("M-19 -2Q-12 4 12 1")}</>}
 {n===5&&<>{E(-19,-8,4,4,c,K)}{E(-5,-8,4,4,c,K)}{E(-12,-1,10,9,c,K)}{E(-16,-2,1.2,1.3)}{E(-9,-2,1.2,1.3)}{E(-12,2,4,3,W)}{E(-12,1,1.6,1.3,K)}</>}
 {n===6&&<>{paintStroke("M-14 -6L-9 4M2 -7L6 4",c,4.5)}{stud(5,-1,1.6)}</>}
 {n===7&&line("M-14 -1L-4 2L5 -4L14 0",G,2.4)}
 {n===8&&<>{line("M-9 -7L2 1M1 -6L-7 1",G,1.8)}{rep(5,k=>box(k*7-16,6,4,3.4,1,K,N))}</>}
 {n===9&&<>{E(-3,-5,9,5,skin)}{P("M-10 -1Q-23 -11 -19 2L-10 -1Q1 8 -1 -5Z",W,K,1)}{stud(-10,-1,1.5)}</>}
 {n===10&&rep(5,k=>E(-16+k*6,-1,1.35,1.35,dark))}
 {n===11&&<>{line("M-15 -2L-5 1L11 -6",W,2.4)}{at(9,-2,P(star,G,dark),0,.48)}</>}
 </g>,i?1:-2))
}

// The inner curve of each mitten overlaps the item while the wrist stays behind it.
function grip(x:number,y:number,flip=false,scale=1){
 const d="M-10 -4C-9 -6 -4 -4 -2 -5C6 -9 12 -3 9 3C6 9 -4 9 -8 5Q-13 1 -10 -4Z";
 return at(x,y,<g transform={flip?"scale(-1 1)":undefined}>{shade(-1,5,14,7,.85)}{P(d,skin,tint(skin,-.7),1.33)}{grain(d)}{shine("M-6 -3Q-3 -2 0 -4Q5 -5 6 -2",1.3)}{fold("M-10 1Q-4 8 7 3Q0 12 -10 1")}</g>,flip?14:-13,scale)
}
function rightProp(n:number,skin:string){
 if(!n)return null
 const stick=(s:string)=>line("M1 7L-5 -34",s,4)
 const shape=[
 null,
 <>{P("M-16 -19H12L8 9H-10Z",W,K)}{box(-18,-24,32,6,2,"#653f29")}{box(-14,-12,24,13,1,"#9f643b")}{emblem(-3,-6,.55)}{shine("M-15 -22H10M-13 -17L-12 -14")}{line("M-7 -31Q-12 -37 -7 -42M1 -31Q-4 -37 1 -42", "#bccbcc",1.4)}</>,
 <>{box(-12,-48,22,65,11,"#edac47")}{rep(4,i=>line("M-8 "+(i*11-35)+"l13 -6","#ffdd95",4))}{shine("M-10 -25Q-12 -42 -5 -45",1.7)}{P("M-14 -9L13 -11L10 16H-10Z","#cf9054",K)}{hem("M-13 -7L12 -9")}{sew("M-9 12H9")}</>,
 <>{rep(3,i=>at(0,-20,leaf,-130+i*44,1.7))}{P("M-13 -19Q0 -26 13 -17L1 15Q-2 20 -13 -19Z","#ff982d",K)}{line("M-10 -12H-3M4 -5H8M-4 2H0","#ba5f19")}{shine("M-10 -15Q-6 -21 5 -19M-7 -7L-4 2")}{grain("M-12 -18H12L0 15Z")}</>,
 <>{line("M0 6Q-29 -11 -9 -54Q2 -77 -20 -91",K,1.5)}{at(-18,-97,<>{P("M0 -24L19 -4L0 26L-18 -4Z",G,K)}{P("M0 -24L19 -4H0V26L-18 -4H0Z",R,K,1)}</>,-16)}{at(-18,-97,<>{sew("M0 -20L16 -4L0 21L-15 -4Z")}{shine("M0 -20V20")}</>,-16)}{rep(3,i=>at(-11-Math.sin(i*1.2)*4,-60+i*16,P("M-5 -4L6 2V-4L-5 3Z",i%2?G:L,K,1)))}</>,
 <>{stick(K)}{E(-4,-37,18,19,"#4e5860",K,2)}{E(-4,-37,15,16,"#273139","#aeb4b4")}{P("M-14 -43Q-5 -54 3 -44Q17 -30 0 -26Q-17 -22 -14 -43Z",W)}{E(-3,-37,6,6,G)}{shine("M-20 -40Q-17 -53 -5 -54M-6 -39Q-5 -41 -3 -41")}{stud(-2,-15,1.55)}</>,
 <>{paintStroke("M-25 0H25","#989e95",6)}{rep(2,i=><>{box(i*34-22,-15,10,30,3,B)}{box(i*50-28,-10,6,20,2,"#232e37")}{shine("M"+(i*34-20)+" -9v17")}{line("M"+(i*34-17)+" -12v24",G,1.35)}</>)}</>,
 <>{stick("#2a6a31")}{at(-5,-38,flower,0,1.4)}{at(-4,-12,leaf,4,1.2)}{at(-4,-18,leaf,-97,1.1)}{rep(8,i=>at(-5,-38,E(0,5,.8,.8,G),i*45))}</>,
 <>{P("M-14 -21H12L0 12Z","#e6a349",K)}{line("M-9 -14L2 -4M6 -15L-3 -7","#9e5c27")}{E(-1,-25,15,13,"#fda3b7",K)}{E(0,-38,12,10,"#ffe6a9",K)}{E(1,-48,4,4,R,K)}{line("M2 -50Q3 -55 8 -56",K,1)}{shine("M-10 -26L-7 -30M-7 -39Q-6 -42 -3 -43",1.8)}{rep(6,i=>at(i*3-8,-24-i%2*3,line("M-1 -1L1 0",i%2?W:R,1.5),i*51))}</>,
 <>{E(-2,-9,19,19,"#ea8034",K,2)}{E(-2,-9,18,18,paint("grain"))}{shine("M-16 -15Q-13 -23 -6 -24",2)}{line("M-20 -10H16M-2 -27V9M-15 -22Q1 -9 -15 4M11 -22Q-5 -9 11 4",K,1.6)}</>,
 <>{box(-4,-19,8,31,3,R)}{rep(3,i=>E(0,-35,5+i*3,18,N,"#475664",1.7))}{shine("M-10 -34Q-9 -51 -1 -52")}{box(-4,-19,8,5,1,G,K,1)}</>
 ][n]
 return at(49,164,<>{at(0,0,shape,n===4?0:-13)}{grip(4,1,true,n===6?.91:1)}</>)
}
function leftProp(n:number,skin:string){
 if(n<2)return null
 const prop=[
 null,null,
 <>{line("M-26 -3C-26 -38 22 -38 22 -3",K,5)}{line("M-26 -3C-26 -38 22 -38 22 -3","#b3916c",1.4)}{E(1,-14,10,9,R,K,1.15)}{at(4,-21,leaf,5,.87)}{at(-12,-9,sprig,8,1.15)}{E(14,-11,7,7,G,K,1)}{box(-29,-11,55,8,3,L)}{P("M-27 -4H24L18 19H-21Z","#2a966c",K)}{rep(6,i=>line("M"+(-18+i*7)+" 2v11","#bceabd",3))}{shine("M-25 -9H22M-17 16H13")}{emblem(-1,7,.78)}</>,
 <>{box(-13,-24,29,40,2,W)}{P("M-13 -24L-5 -35H11L16 -24Z",B,K)}{box(-6,-38,18,4,1,W)}{box(-12,-16,27,19,1,"#79b5df",N)}{P("M7 -23L15 -24V15H7Z","#274e6a69")}{E(0,-7,6,6,W)}{at(-1,-6,sprig,0,.41)}{shine("M-10 -21V9")}</>,
 <>{line("M-2 -18L1 -29",K,3)}{at(-1,-22,leaf)}{P("M0 -19C25 -31 24 11 7 13L-2 11C-22 20 -27 -30 0 -19Z",R,K)}{E(-10,-11,2,3,W)}{E(-7,-15,1.2,1.2,W)}{shine("M7 -18Q14 -18 15 -12")}{shade(0,-18,6,2)}</>,
 <>{P("M-15 -35L-9 -32L-3 -35L3 -32L9 -35L15 -32V16L9 13L3 16L-3 13L-9 16L-15 13Z",W,K)}{at(-1,-25,sprig,0,.53)}{rep(5,i=><>{line("M-10 "+(-17+i*4)+"h"+(i%2?8:12),K,.9)}{line("M6 "+(-17+i*4)+"h4",K,.9)}</>)}{fold("M11 -32L15 -32V16L10 13L7 14Z")}{rep(8,i=>line("M"+(-10+i*2.6)+" 4v5",K,i%2?1:2))}</>,
 <>{box(-15,-34,28,48,5,"#33313b")}{box(-12,-30,22,38,3,"#a6edd4",N)}{at(-2,-12,sprig,4,.82)}{fold("M-12 -29L6 -29L-12 -9Z","#fffdf859")}{E(-1,-32,1,1,B)}{shine("M-14 1V-28Q-14 -33 -10 -33H8")}{line("M-7 1H6","#27654e",2)}</>,
 <>{box(-17,-20,34,34,7,"#f1a023")}{box(-15,-25,30,7,2,"#946432")}{box(-16,-12,32,17,2,W,N)}{E(0,-4,9,6,G,K)}{line("M-4 -8V0M1 -9V1",K,2)}{E(-4,-11,3,3,"#fff8ed",K,.8)}{E(2,-11,3,3,"#fff8ed",K,.8)}{shine("M-14 -15H-9M-12 -23H10")}{sew("M-12 -21H12")}</>,
 <>{P("M-23 -25L22 -25L5 16H-5Z","#eaba83",K)}{rep(3,i=>at(-14+i*14,i===1?-40:-29,<>{at(2,1,leaf,35)}{flower}{E(0,0,5,5,i===1?R:W)}</>,i*44,.87))}{paintStroke("M-9 1H9",R,3)}{fold("M-20 -22L6 1L-5 1Z")}{at(2,-16,flower,0,.69)}{shine("M-17 -18L-10 -5")}</>,
 <>{line("M1 -17L5 -42H13",R,3)}{P("M-17 -23H15L11 14H-11Z","#f6943a",K)}{box(-18,-26,35,6,2,W)}{E(0,-4,9,9,"#ffde70",W,2)}{line("M0 -12V4M-7 -4H7M-5 -10L6 2M6 -10L-5 2",W,1.1)}{shine("M-13 -18L-10 -2",2.1)}{at(-10,-23,leaf,-72,.8)}</>,
 <>{box(-21,-30,39,48,3,B)}{box(-18,-27,34,42,2,"#4e947d",W,1)}{at(-2,-10,sprig,0,.94)}{line("M-15 -24V13",K,1.4)}{sew("M-12 -23H12V10")}{shine("M-19 -22V7M-18 -28H12")}{line("M-11 3H10M-7 8H5",W,1.6)}{P("M5 14V23L9 20L13 23V14Z",R,K,1)}</>,
 <>{P("M-12 -21C-7 -42 10 -37 14 -16C29 22 -29 25 -12 -21Z","#bdd663","#335824",4)}{E(1,-3,10,11,"#93502c",K)}{E(-3,-7,2,2,"#ffc38c")}{shine("M-11 -15Q-6 -38 5 -31",2)}{E(1,-3,9,10,paint("grain"))}</>
 ][n]
 if(n===2)return at(181,196,<>{at(0,0,prop,9)}{grip(-7,-26,false,1.06)}</>);
 return at(182,171,<>{at(0,0,prop,12)}{grip(n===10?-12:n===4?-11:-9,2)}</>)
}

function gem(){
 const sides=[[118,2],[216,51],[224,170],[118,233],[11,170],[20,51]];
 const profile=(r:number)=>sides.map(([x,y])=>[118+(x-118)*r,114+(y-114)*r].join(" ")),hull=(r:number)=>"M"+profile(r).join("L")+"Z";
 const facet=(i:number,a:number,b:number)=>{const j=(i+1)%6,A=profile(a),B=profile(b);return "M"+A[i]+"L"+A[j]+"L"+B[j]+"L"+B[i]+"Z"};
 const spark=<>{E(0,0,13,13,paint("halo"))}{fold("M0 -11C1 -2 2 -1 9 0C2 .8 1 2 0 11C-1 2 -2 1 -9 0C-2 -1 -1 -2 0 -11","#b8fff6")}{E(0,0,1.65,1.65,"#ffffff")}</>;
 return <>
 <defs>
 <radialGradient id={ns+"halo"}><stop stopColor="#13ffdf"/><stop offset="1" stopColor="#00ffde" stopOpacity="0"/></radialGradient>
 <radialGradient id={ns+"deep"} cx=".45" cy=".51" fx=".32" fy=".28" r=".62"><stop stopColor="#62e4b5"/><stop offset=".48" stopColor="#139676"/><stop offset=".81" stopColor="#045d52"/><stop offset="1" stopColor="#022f32"/></radialGradient>
 <linearGradient id={ns+"rim"} x2=".63" y2="1"><stop stopColor="#fbffe5"/><stop offset=".26" stopColor="#b0f7ce"/><stop offset=".48" stopColor="#1a705a"/><stop offset=".72" stopColor="#ffe7a6"/><stop offset="1" stopColor="#9ccdb0"/></linearGradient>
 </defs>
 {shade(118,202,109,31,.48)}
 {P(hull(1),paint("deep"),"#214e43",3)}
 {rep(6,i=><>{P(facet(i,1,.95),paint("rim"),"#375646",.85)}
 {P(facet(i,.95,.82),["#45b28f","#36856b","#7dc491","#91d8ac","#64cba2","#19bb91"][i],"#c3f6ce",.8)}
 {P(facet(i,.82,.77),["#217958","#075c4f","#2b8367","#056555","#30927c","#178e71"][i],"#143e37",.52)}
 {line("M"+profile(.985)[i]+"L"+profile(.8)[i],"#fffdceae",1.38)}</>)}
 {P(hull(.82),N,paint("rim"),1.7)}{P(hull(.965),N,"#fff6cb",1.22)}
 {fold("M23 53L114 8L47 53L27 151ZM118 7L207 52L180 49ZM200 73L212 54L217 164L208 133ZM17 168L51 168L104 217Z","#dbffd47e")}
 {fold("M21 162L49 168L28 99ZM134 214L219 169L198 164L175 165ZM190 64L211 58L211 136Z","#10443777")}
 {fold("M43 69L112 33L178 53L91 47L42 114Z","#b8ffdc21")}
 {rep(10,i=><g opacity={.14+i%3*.12}>{box(i%2?186+i%3*3:39+(i*7)%14,57+(i*23)%90,1.6+i%3,4+i%4*4,2,"#a1ffe9",N)}</g>)}
 {grain(hull(.96))}
 {at(47,97,spark,0,1.09)}{at(60,62,spark,0,.65)}{at(190,106,spark,0,1.13)}{at(195,133,spark,0,.69)}{at(51,125,spark,0,.5)}{at(171,43,spark,0,.4)}
 {shade(119,191,84,20,.91)}
 </>
}


 const scene=BEAN_BACKGROUNDS[background]??"None";
 const drawing=(<>
 {scene==="Emerald gem"?gem():scene!=="None"&&<BeanBackdrop background={scene} ns={ns}/>}
 <g transform={scene!=="None"?"translate(13.9 7) scale(.88)":undefined}>
 
 {hairstyle(look.hair,c("hair"),wash(c("hair")),true,look.hat)}
      {!look.shoes && (<g id={ns + "feet"}>
        <g id={ns + "far-foot"}>
          <path d="M71 206.1C71 198.9 79.8 193.2 89.2 193.2C98.9 193.2 104.8 198 104.8 204.1C104.8 211.8 96.3 216.1 86.1 216.1C77.2 216.1 71 212.4 71 206.1Z" fill={paint("f1")} stroke="#432c17" strokeWidth="1.55" />
          {textured && <path d="M71 206.1C71 198.9 79.8 193.2 89.2 193.2C98.9 193.2 104.8 198 104.8 204.1C104.8 211.8 96.3 216.1 86.1 216.1C77.2 216.1 71 212.4 71 206.1Z" fill={paint("grain")} />}
          <ellipse cx="77.4" cy="206.3" rx="2.5" ry="1.22" fill="#fffdf2" transform="rotate(-34 77.4 206.3)" opacity="0.65" />
        </g>
        <g id={ns + "near-foot"}>
          <path d="M133.3 207.7C133.3 200.2 140.3 195.5 149 195.5C158 195.5 166.2 200.6 166.2 207.9C166.2 214.7 159.8 218.6 149.6 218.6C139.3 218.6 133.3 214.1 133.3 207.7Z" fill={paint("f2")} stroke="#432c17" strokeWidth="1.55" />
          {textured && <path d="M133.3 207.7C133.3 200.2 140.3 195.5 149 195.5C158 195.5 166.2 200.6 166.2 207.9C166.2 214.7 159.8 218.6 149.6 218.6C139.3 218.6 133.3 214.1 133.3 207.7Z" fill={paint("grain")} />}
          <ellipse cx="140.9" cy="211.2" rx="2.35" ry="1.14" fill="#fffdf2" transform="rotate(-25 140.9 211.2)" opacity="0.56" />
        </g>
      </g>)}
      {look.shoes===1 && (<g id={ns + "boots"}>
        <path d="M79 198C72.8 201 67.3 211 74 213.6C83 216.6 106 215.8 104.8 205L102 201Z" fill={paint("leather")} stroke="#2a2014" strokeWidth="1.8" />
        {textured && <path d="M79 198C72.8 201 67.3 211 74 213.6C83 216.6 106 215.8 104.8 205L102 201Z" fill={paint("grain")} />}
        <path d="M134 206C130 217 142 218 151 217.8C166 217.4 171 211 162 201L157 199Z" fill={paint("leather")} stroke="#2a2014" strokeWidth="1.8" />
        {textured && <path d="M134 206C130 217 142 218 151 217.8C166 217.4 171 211 162 201L157 199Z" fill={paint("grain")} />}
        <path d="M72 212Q80 218 101 212M136 214Q150 220 163 214" fill="none" stroke="#ca9e70" strokeWidth="0.7" opacity="0.38" />
        <ellipse cx="76" cy="207" rx="3.6" ry="1.3" fill="#ffdb98" transform="rotate(-29 76 207)" opacity="0.44" />
        <ellipse cx="140" cy="211" rx="2.6" ry="1.3" fill="#ffdb98" transform="rotate(-23 140 211)" opacity="0.34" />
      </g>)}
      {look.hat===1 && (<g id={ns + "hat-back"}>
        <path d="M51.5 80Q53.4 85 66 91.4L173.3 99Q188 95 188 88Q134 51 51.5 80Z" fill={paint("under")} stroke="#432a0d" strokeWidth="1.8" />
        {textured && <path d="M51.5 80Q53.4 85 66 91.4L173.3 99Q188 95 188 88Q134 51 51.5 80Z" fill={paint("grain")} />}
      </g>)}
{shoes(look.shoes,c("shoes"),c("shoes"))}
      <g id={ns + "far-arm"}>
        <path d="M64 119.6C57 119.6 46 142.2 46 156.4C46 164.6 50.9 171.2 57.8 171.2C64.6 171.2 68 163 68 148L68 127Z" fill={paint("farArm")} stroke="#432c17" strokeWidth="1.55" />
        {textured && <path d="M64 119.6C57 119.6 46 142.2 46 156.4C46 164.6 50.9 171.2 57.8 171.2C64.6 171.2 68 163 68 148L68 127Z" fill={paint("grain")} />}
        <path d="M47.8 154Q49 140 57.4 127Q50.7 142 47.8 154Z" fill="#fffdf2" opacity="0.84" />
        <ellipse cx="51.8" cy="139.2" rx="3.7" ry="0.86" fill="#fffdf2" transform="rotate(-67 51.8 139.2)" opacity="0.62" />
      </g>
{sleeves(look.top,c("top"),c("top"),false,paint("far"))}
      <g id={ns + "body"}>
        <path d="M59.1 166.6C59.1 145.7 60.1 116.2 65.4 91.1C70.8 65.7 84.2 43.6 116 43.4C147.7 43.3 163.4 62.7 170.6 87.9C176.3 107.5 179.5 128.5 180 148.1C180.45 165.74 182.9 183.6 172.6 196.5C164.2 207 144.4 208.5 120.1 207.8C99.27 207.2 73 204.6 64.7 192.7C60.55 186.75 59.1 177.3 59.1 166.6Z" fill={paint("cream")} />
        <g clipPath={paint("mask")}>
          <path d="M59.1 166.6C59.1 145.7 60.1 116.2 65.4 91.1C70.8 65.7 84.2 43.6 116 43.4C147.7 43.3 163.4 62.7 170.6 87.9C176.3 107.5 179.5 128.5 180 148.1C180.45 165.74 182.9 183.6 172.6 196.5C164.2 207 144.4 208.5 120.1 207.8C99.27 207.2 73 204.6 64.7 192.7C60.55 186.75 59.1 177.3 59.1 166.6Z" fill={paint("light")} />
          <path d="M59.1 166.6C59.1 145.7 60.1 116.2 65.4 91.1C70.8 65.7 84.2 43.6 116 43.4C147.7 43.3 163.4 62.7 170.6 87.9C176.3 107.5 179.5 128.5 180 148.1C180.45 165.74 182.9 183.6 172.6 196.5C164.2 207 144.4 208.5 120.1 207.8C99.27 207.2 73 204.6 64.7 192.7C60.55 186.75 59.1 177.3 59.1 166.6Z" fill={paint("bounce")} />
          <g transform="translate(162 158) rotate(-4) scale(20 37)" opacity="0.85">
            <ellipse cx="0" cy="0" rx="1" ry="1" fill={paint("soft")} transform="rotate(0 0 0)" opacity="1" />
          </g>
          <g transform="translate(182 186) rotate(-38) scale(53 22)" opacity="0.35">
            <ellipse cx="0" cy="0" rx="1" ry="1" fill={paint("soft")} transform="rotate(0 0 0)" opacity="1" />
          </g>
          <path d="M62.7 124C66.3 64 90 45.5 121 45Q71 51 62.7 124Z" fill="#fffdf0" opacity="0.81" />
          <path d="M84 58.7Q92 48 111 47.1Q104 48.2 84 58.7Z" fill="#fffdf2" opacity="0.87" />
          <path d="M62 178Q66 196 90 201Q65 198 62 178" fill="#ffdf9f" opacity="0.48" />
          {textured && <path d="M59.1 166.6C59.1 145.7 60.1 116.2 65.4 91.1C70.8 65.7 84.2 43.6 116 43.4C147.7 43.3 163.4 62.7 170.6 87.9C176.3 107.5 179.5 128.5 180 148.1C180.45 165.74 182.9 183.6 172.6 196.5C164.2 207 144.4 208.5 120.1 207.8C99.27 207.2 73 204.6 64.7 192.7C60.55 186.75 59.1 177.3 59.1 166.6Z" fill={paint("grain")} />}
        </g>
        <path d="M59.1 166.6C59.1 145.7 60.1 116.2 65.4 91.1C70.8 65.7 84.2 43.6 116 43.4C147.7 43.3 163.4 62.7 170.6 87.9C176.3 107.5 179.5 128.5 180 148.1C180.45 165.74 182.9 183.6 172.6 196.5C164.2 207 144.4 208.5 120.1 207.8C99.27 207.2 73 204.6 64.7 192.7C60.55 186.75 59.1 177.3 59.1 166.6Z" fill="none" stroke={paint("rim")} strokeWidth="1.78" />
      </g>
<g clipPath={paint("mask")}>{skinPattern(look.body)}</g>
      {look.hat===1 && (<g id={ns + "hat-shadow"}>
        <g clipPath={paint("mask")}>
          <g transform="translate(114 71) rotate(3) scale(73 19)" opacity="1">
            <ellipse cx="0" cy="0" rx="1" ry="1" fill={paint("soft")} transform="rotate(0 0 0)" opacity="1" />
          </g>
        </g>
      </g>)}
{(look.hair||look.hat>1&&look.hat<11)?<g clipPath={paint("mask")}>{shade(116,71,78,25,.91,2)}{shade(111,70,58,15,.86,2)}</g>:null}
{look.top!==2&&shirts(look.top,c("top"),c("top"),paint("mask"),!!look.bottom)}
<g clipPath={look.bottom&&look.bottom!==10?paint("bib"):undefined}>
      {look.top===1 && (<g id={ns + "overalls"}>
        <path d="M62.7 106Q64.4 123 77.8 142.4Q71 151.9 67.5 144.3C61 135 57.8 126.8 58.1 123.4Q58.6 110.9 62.7 106Z" fill={paint("seam")} stroke="#232917" strokeWidth="1.5" />
        {textured && <path d="M62.7 106Q64.4 123 77.8 142.4Q71 151.9 67.5 144.3C61 135 57.8 126.8 58.1 123.4Q58.6 110.9 62.7 106Z" fill={paint("grain")} />}
        <path d="M164 78C168 103 153 121 124.1 143L134.4 155Q157 128 177.5 117.5Q175.2 91 169 80Q165 72 164 78Z" fill={paint("seam")} stroke="#232917" strokeWidth="1.65" />
        {textured && <path d="M164 78C168 103 153 121 124.1 143L134.4 155Q157 128 177.5 117.5Q175.2 91 169 80Q165 72 164 78Z" fill={paint("grain")} />}
        <path d="M62.8 116Q63.2 125 72.9 140M132 141C153 123 169 101 166 80" fill="none" stroke="#d4d783" strokeWidth="1" opacity="0.56" />
        <path d="M59.8 169.1L67 172L66.6 147Q66.5 140 73.4 140.6L123 142.7Q131.3 143 132 150L133 169Q152 166 180.7 152C182.4 184 179.9 207.3 146 207.7C122 209.7 77 207.8 65.9 194C61.6 189.1 59.5 180.2 59.8 169.1Z" fill={paint("olive")} stroke="#232917" strokeWidth="1.8" />
        {textured && <path d="M59.8 169.1L67 172L66.6 147Q66.5 140 73.4 140.6L123 142.7Q131.3 143 132 150L133 169Q152 166 180.7 152C182.4 184 179.9 207.3 146 207.7C122 209.7 77 207.8 65.9 194C61.6 189.1 59.5 180.2 59.8 169.1Z" fill={paint("grain")} />}
        <path d="M62.1 172L68.7 175L68.6 149Q68.4 142 74 142.6L122 144.7" fill="none" stroke="#deeb92" strokeWidth="1.3" opacity="0.49" />
        <path d="M62 177L70 181L70 151M77 144L121 146M65 188Q73 202 98 203M151 204Q166 203 174 189" strokeDasharray="1.5 2.1" fill="none" stroke="#efd990" strokeWidth="0.63" opacity="0.5" />
        <g id={ns + "stud-72.6"}>
          <ellipse cx="72.6" cy="147.8" rx="4.1" ry="5.8" fill="#26371b" transform="rotate(0 72.6 147.8)" opacity="1" />
          <ellipse cx="72.6" cy="147.4" rx="3.35" ry="4.9" fill="#4f672b" transform="rotate(0 72.6 147.4)" opacity="1" />
          <ellipse cx="72.6" cy="146.6" rx="2.72" ry="3.88" fill="#839346" transform="rotate(0 72.6 146.6)" opacity="1" />
          <ellipse cx="71.8" cy="144.9" rx="1" ry="0.7" fill="#d3d982" transform="rotate(-37 71.8 144.9)" opacity="0.66" />
        </g>
        <g id={ns + "stud-126.8"}>
          <ellipse cx="126.8" cy="150.8" rx="4.1" ry="5.8" fill="#26371b" transform="rotate(0 126.8 150.8)" opacity="1" />
          <ellipse cx="126.8" cy="150.4" rx="3.35" ry="4.9" fill="#4f672b" transform="rotate(0 126.8 150.4)" opacity="1" />
          <ellipse cx="126.8" cy="149.6" rx="2.72" ry="3.88" fill="#839346" transform="rotate(0 126.8 149.6)" opacity="1" />
          <ellipse cx="126" cy="147.9" rx="1" ry="0.7" fill="#d3d982" transform="rotate(-37 126 147.9)" opacity="0.66" />
        </g>
        <path d="M77.8 155.3Q99 157.8 119.5 157.5L118.4 184Q118.3 190 99.9 195Q80.1 190.7 77.8 184.9Z" fill={paint("seam")} stroke="#324923" strokeWidth="1.4" />
        {textured && <path d="M77.8 155.3Q99 157.8 119.5 157.5L118.4 184Q118.3 190 99.9 195Q80.1 190.7 77.8 184.9Z" fill={paint("grain")} />}
        <path d="M80 158.7L117.2 160.6L116 184Q115 188 100 193Q82.7 189 80 183.9Z" strokeDasharray="1.5 2.1" fill="none" stroke="#efd990" strokeWidth="0.63" opacity="0.5" />
        <path d="M79 156.1L117.6 158.2" fill="none" stroke="#d7de96" strokeWidth="1" opacity="0.43" />
      </g>)}
</g>
{pants(look.bottom,c("bottom"),c("bottom"),paint("mask"))}
{look.top===2&&shirts(look.top,c("top"),c("top"),paint("mask"),!!look.bottom)}
{hairstyle(look.hair,c("hair"),wash(c("hair")),false,look.hat)}
{details(look.face)}
{look.eyes?eyes(look.eyes):<>
        <g id={ns + "far-eye"}>
          <ellipse cx="84" cy="99.44999999999999" rx="6.819999999999999" ry="9.6" fill="#fffdf2" transform="rotate(5 84 99.44999999999999)" opacity="0.68" />
          <ellipse cx="84" cy="99.1" rx="6.1" ry="8.9" fill={paint("far-eye-iris")} transform="rotate(5 84 99.1)" opacity="1" />
          <ellipse cx="82.55" cy="95.64999999999999" rx="1.45" ry="1.78" fill="#fffdf2" transform="rotate(25 82.55 95.64999999999999)" opacity="0.96" />
        </g>
        <g id={ns + "near-eye"}>
          <ellipse cx="128.9" cy="100.44999999999999" rx="7.52" ry="9.899999999999999" fill="#fffdf2" transform="rotate(0 128.9 100.44999999999999)" opacity="0.68" />
          <ellipse cx="128.9" cy="100.1" rx="6.8" ry="9.2" fill={paint("near-eye-iris")} transform="rotate(0 128.9 100.1)" opacity="1" />
          <ellipse cx="127.45" cy="96.64999999999999" rx="1.45" ry="1.78" fill="#fffdf2" transform="rotate(25 127.45 96.64999999999999)" opacity="0.96" />
        </g>
</>}
{facial(look.beard,c("beard"))}
{look.mouth?mouth(look.mouth):
        <g id={ns + "mouth"}>
          <g transform="translate(0 .8)">
            <path d="M93.7 113.6C92.7 111.7 94.3 109.6 96 110.8Q105.7 116.3 115.7 110.5C117.2 109.5 119 111 117.9 113.3Q114.1 120.9 105.5 121C100.4 120.9 96.1 117.5 93.7 113.6Z" fill="#fffdf2" stroke="#fffdf2" strokeWidth="1.5" opacity="0.65" />
          </g>
          <path d="M93.7 113.6C92.7 111.7 94.3 109.6 96 110.8Q105.7 116.3 115.7 110.5C117.2 109.5 119 111 117.9 113.3Q114.1 120.9 105.5 121C100.4 120.9 96.1 117.5 93.7 113.6Z" fill={paint("smile")} />
          <path d="M98.5 118Q105 114.4 113 118Q106 124 98.5 118Z" fill={paint("tongue")} />
          <path d="M93.7 113.6C92.7 111.7 94.3 109.6 96 110.8Q105.7 116.3 115.7 110.5C117.2 109.5 119 111 117.9 113.3Q114.1 120.9 105.5 121C100.4 120.9 96.1 117.5 93.7 113.6Z" fill="none" stroke="#301f0e" strokeWidth="1.24" />
        </g>
}
      {look.hat===1 && (<g id={ns + "straw-hat"}>
        <path d="M73.6 60L83.3 33C91 23.7 135.4 17.2 160.8 35.8Q165 38.3 166.5 49L170.4 67Z" fill={paint("honey")} stroke="#432a0d" strokeWidth="1.8" />
        {textured && <path d="M73.6 60L83.3 33C91 23.7 135.4 17.2 160.8 35.8Q165 38.3 166.5 49L170.4 67Z" fill={paint("grain")} />}
        <path d="M81.4 49Q85 32 91.8 30.9Q109 22 131 25.4" fill="none" stroke="#fff4b1" strokeWidth="1.8" opacity="0.77" />
        <path d="M94 30L88 48M142 29L147 50M154 34L158 55" fill="none" stroke="#82511e" strokeWidth="1.1" opacity="0.52" />
        <path d="M76.6 53Q82.5 41 135 47Q163 50 168.5 59L170.2 69L73.3 61.8Z" fill={paint("brim")} stroke="#754618" strokeWidth="1.15" />
        {textured && <path d="M76.6 53Q82.5 41 135 47Q163 50 168.5 59L170.2 69L73.3 61.8Z" fill={paint("grain")} />}
        <path d="M51.3 80Q51.6 76 75.7 59.8C92.7 51.1 151.6 54.7 169.2 66.3C175.8 73.6 189.9 83.2 187.9 90.1C158.1 73.6 89.4 60.8 51.3 80Z" fill={paint("brim")} stroke="#432a0d" strokeWidth="1.65" />
        {textured && <path d="M51.3 80Q51.6 76 75.7 59.8C92.7 51.1 151.6 54.7 169.2 66.3C175.8 73.6 189.9 83.2 187.9 90.1C158.1 73.6 89.4 60.8 51.3 80Z" fill={paint("grain")} />}
        <path d="M53.4 77.6C89.9 59.8 158 72.8 186.4 88.2M60 72.3Q79 56.4 94 57.7" fill="none" stroke="#ffe8a4" strokeWidth="1.5" opacity="0.83" />
        <path d="M122 55.6Q134 57.3 143 69M152 62L161 76" fill="none" stroke="#956325" strokeWidth="0.9" opacity="0.54" />
        <g transform="translate(108 46) scale(0.16)">
          <path d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z" fill={paint("leaf")} stroke="#232917" strokeWidth="7" />
          {textured && <path d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z" fill={paint("grain")} />}
          <path d="M-24 64Q-1 23 79 -31M-7 37L-33 -39" fill="none" stroke="#232917" strokeWidth="5" />
          <path d="M-38 -51Q-21 -43 -12 -17M24 1Q57 -31 88 -38" fill="none" stroke="#f4f399" strokeWidth="5" opacity="0.64" />
        </g>
      </g>)}
{hats(look.hat,c("hat"),c("hat"))}
      {look.glasses===1 && (<g id={ns + "spectacles"}>
        <path d="M63.2 95L72 97M96 98Q105.4 92.1 115 98M142 99L171.5 92" fill="none" stroke="#38271c" strokeWidth="2.6" />
        <g transform="translate(84 98.5) scale(0.144 .145)">
          <circle r="86" fill="#c4fff9" fillOpacity=".12" stroke="#36261b" strokeWidth="16" />
          <path d="M-64 -39Q-36 -82 19 -73" fill="none" stroke="#ffd676" strokeWidth="6" />
          <path d="M16 -61L43 -37M30 -63L51 -45" fill="none" stroke="#fffdf2" strokeWidth="7" opacity="0.73" />
        </g>
        <g transform="translate(129 99.5) scale(0.157 .145)">
          <circle r="86" fill="#c4fff9" fillOpacity=".12" stroke="#36261b" strokeWidth="16" />
          <path d="M-64 -39Q-36 -82 19 -73" fill="none" stroke="#ffd676" strokeWidth="6" />
          <path d="M16 -61L43 -37M30 -63L51 -45" fill="none" stroke="#fffdf2" strokeWidth="7" opacity="0.73" />
        </g>
      </g>)}
{eyewear(look.glasses,c("glasses"))}
{look.top||look.bottom?<g clipPath={paint("mask")}>{shade(162,156,19,38,.88,-8)}</g>:null}
      <g id={ns + "near-arm"}>
        <path d="M155.1 147C155.1 130.7 162.9 114.1 170.9 114.1C176.3 114.1 183.1 127.2 186.7 136.9C189.04 143.2 190.05 150.6 190.05 156.1C190.05 169.4 181.6 181.5 172.6 181.5C161.2 181.5 155.1 166.8 155.1 147Z" fill={paint("arm")} />
        {textured && <path d="M155.1 147C155.1 130.7 162.9 114.1 170.9 114.1C176.3 114.1 183.1 127.2 186.7 136.9C189.04 143.2 190.05 150.6 190.05 156.1C190.05 169.4 181.6 181.5 172.6 181.5C161.2 181.5 155.1 166.8 155.1 147Z" fill={paint("grain")} />}
{sleeves(look.top,c("top"),c("top"),true,paint("front"))}
        <path d="M155.1 147C155.1 130.7 162.9 114.1 170.9 114.1C176.3 114.1 183.1 127.2 186.7 136.9C189.04 143.2 190.05 150.6 190.05 156.1C190.05 169.4 181.6 181.5 172.6 181.5C161.2 181.5 155.1 166.8 155.1 147Z" fill="none" stroke={paint("armedge")} strokeWidth="1.78" />
        <path d="M175 117.8C181.8 126.2 188.6 143.2 188.6 155.3Q184.4 132.1 175 117.8Z" fill="#ffedc3" opacity="0.67" />
        <path d="M161.8 172.4C168.4 181.8 180.4 181.6 187.5 163.1C183.4 181.4 168.9 185.5 161.8 172.4Z" fill="#f6d79f" opacity="0.4" />
        <ellipse cx="164" cy="132" rx="4.1" ry="1.1" fill="#fffdf2" transform="rotate(-58 164 132)" opacity="0.43" />
      </g>
      {look.left===1 && shade(132,179,50,35,.85,-7)}
      {look.left===1 && (<g id={ns + "tote-layer"} transform="translate(12 -5) scale(.174 .198)">
        <g id={ns + "market-tote"}>
          <path d="M470 835Q685 716 875 796L836 1010L633 1081Z" fill={paint("under")} stroke="#52401f" strokeWidth="1.55" />
          {textured && <path d="M470 835Q685 716 875 796L836 1010L633 1081Z" fill={paint("grain")} />}
          <g transform="translate(38 44)">
            <path d="M510 861C380 725 413 658 449 675Q496 688 559 807Z" fill={paint("bread")} stroke="#432c17" strokeWidth="9" />
            {textured && <path d="M510 861C380 725 413 658 449 675Q496 688 559 807Z" fill={paint("grain")} />}
            <path d="M426 707L464 691M444 747L487 724M465 783L506 760" fill="none" stroke="#ffde88" strokeWidth="11" />
          </g>
          <g transform="translate(38 66) rotate(-14 575 734)">
            <path d="M522 849V725Q522 715 543 683V630H610V681Q635 702 635 725V857Z" fill={paint("bottle")} stroke="#493e19" strokeWidth="9" />
            {textured && <path d="M522 849V725Q522 715 543 683V630H610V681Q635 702 635 725V857Z" fill={paint("grain")} />}
            <path d="M537 649V612Q572 596 615 612V648Z" fill="#597439" stroke="#232917" strokeWidth="9" />
            {textured && <path d="M537 649V612Q572 596 615 612V648Z" fill={paint("grain")} />}
            <path d="M531 736H626V829H531Z" fill="#a6bd6b" />
            <path d="M546 707L552 693" fill="none" stroke="#fffdf2" strokeWidth="8" />
          </g>
          <path d="M710 732Q708 672 725 673Q705 617 742 635Q737 593 768 603Q788 544 808 605Q859 580 838 639Q897 630 844 712L760 770Z" fill={paint("leaf")} stroke="#314224" strokeWidth="8"/>
          <path d="M796 606L759 746M780 684L822 650M784 653L759 624" stroke="#f8e886" strokeWidth="5" opacity=".7" fill="none"/>
          <g transform="translate(746 742) scale(1.28)">
            <path d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z" fill={paint("leaf")} stroke="#232917" strokeWidth="7" />
            {textured && <path d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z" fill={paint("grain")} />}
            <path d="M-24 64Q-1 23 79 -31M-7 37L-33 -39" fill="none" stroke="#232917" strokeWidth="5" />
            <path d="M-38 -51Q-21 -43 -12 -17M24 1Q57 -31 88 -38" fill="none" stroke="#f4f399" strokeWidth="5" opacity="0.64" />
          </g>
          <g transform="translate(717 777) scale(1.17)">
            <path d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z" fill={paint("leaf")} stroke="#232917" strokeWidth="7" />
            {textured && <path d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z" fill={paint("grain")} />}
            <path d="M-24 64Q-1 23 79 -31M-7 37L-33 -39" fill="none" stroke="#232917" strokeWidth="5" />
            <path d="M-38 -51Q-21 -43 -12 -17M24 1Q57 -31 88 -38" fill="none" stroke="#f4f399" strokeWidth="5" opacity="0.64" />
          </g>
          <ellipse cx="691" cy="849" rx="83" ry="74" fill={paint("orange")} transform="rotate(0 691 849)" opacity="1" />
          <ellipse cx="669" cy="802" rx="14" ry="6" fill="#fffdd9" transform="rotate(-27 669 802)" opacity="0.85" />
          <path d="M471 817Q534 837 587 877Q783 862 878 786L850 1025Q753 1096 632 1104L520 1040Z" fill={paint("tote")} stroke="#4c401e" strokeWidth="11" />
          {textured && <path d="M471 817Q534 837 587 877Q783 862 878 786L850 1025Q753 1096 632 1104L520 1040Z" fill={paint("grain")} />}
          <path d="M484 834L577 882L626 1092L525 1034Z" fill="#695029" opacity="0.37" />
          <path d="M487 834L589 883Q756 871 866 803M594 892L642 1091" fill="none" stroke="#ffedac" strokeWidth="8" />
          <path d="M503 865L534 1021L629 1073M650 1082Q765 1061 835 1014L857 843M603 897Q750 882 846 835" stroke="#816736" strokeDasharray="8 9" strokeWidth="4" fill="none" opacity=".75"/>
          <path d="M515 853L552 1014L613 1072L560 1010Z" fill="#493815" opacity=".33"/>
          <g transform="translate(709 969) scale(0.85)">
            <path d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z" fill={paint("leaf")} stroke="#232917" strokeWidth="7" />
            {textured && <path d="M-13 52Q-71 10 -39 -66Q13 -51 13 9Q34 -42 104 -52Q108 37 -13 52Z" fill={paint("grain")} />}
            <path d="M-24 64Q-1 23 79 -31M-7 37L-33 -39" fill="none" stroke="#232917" strokeWidth="5" />
            <path d="M-38 -51Q-21 -43 -12 -17M24 1Q57 -31 88 -38" fill="none" stroke="#f4f399" strokeWidth="5" opacity="0.64" />
          </g>
        </g>
      </g>)}
{rightProp(look.right,skin)}{leftProp(look.left,skin)}
</g></>);
 return (<svg xmlns="http://www.w3.org/2000/svg" viewBox={view} width={size} height={size} className={className} strokeLinejoin="round" strokeLinecap="round" role="img" aria-label={label}>
 <defs>
        {textured && <pattern id={ns + "grain"} patternUnits="userSpaceOnUse" width="104" height="104" patternTransform="scale(.19)">
          <path d="M6 74l5 -3M49 0l1 -0M68 91l1 -1M50 10l1 -2M67 38l3 -2M49 24l5 -1M66 18l1 -0M44 4l3 -1M40 57l4 -1M66 45l2 -3M52 64l5 -2M62 93l3 -3M51 83l1 -2M46 30l4 -0M79 84l3 -2M51 67l5 -3M80 20l2 -0M81 53l4 -1M95 77l1 -3M85 81l4 -0M101 73l3 -3M55 58l5 -1M63 22l2 -3M96 56l2 -0M70 95l1 -2M24 6l5 -3M45 56l1 -3M11 71l2 -2M24 78l3 -0M45 74l3 -2M21 74l2 -2M78 99l5 -3M64 73l2 -3M1 27l5 -1M93 32l2 -3M6 75l5 -1M76 86l1 -3M75 98l3 -3M10 45l3 -1M64 47l3 -1M1 5l2 -2M93 37l3 -2M55 37l5 -2M82 13l4 -3M28 68l1 -3M87 55l1 -1M66 98l1 -0M53 71l1 -1M40 91l5 -0M101 46l3 -2M12 28l5 -2M102 4l2 -3M2 47l3 -3M20 43l4 -0M45 36l2 -2M64 46l5 -0M15 43l3 -3M82 59l2 -3M7 78l4 -3M24 70l1 -3M98 68l5 -1M53 75l5 -2M22 69l5 -0M72 90l5 -1M59 94l1 -2M70 19l1 -0M100 82l4 -0M78 25l2 -0M61 18l5 -1M17 91l4 -0M54 71l1 -0M34 43l3 -3M39 8l2 -3M27 60l4 -1M69 49l1 -0M99 33l3 -0M29 78l2 -2M6 49l2 -2M82 92l5 -2M99 103l1 -2M8 50l2 -1M48 30l4 -3M53 75l1 -2M23 52l4 -0M86 9l4 -1M82 90l5 -0M68 40l3 -0M29 45l5 -1M67 92l4 -1M14 63l5 -3M51 13l4 -1M83 41l1 -2M3 92l5 -1M16 95l2 -2M84 67l4 -1M41 40l4 -3M92 48l1 -1M29 56l5 -2M95 39l5 -2M64 69l4 -2M52 86l4 -3M24 93l4 -0M82 102l4 -3M85 18l5 -3M29 56l5 -1M102 17l5 -3M47 85l4 -1M5 14l4 -0M69 75l3 -1M90 87l5 -0M15 4l5 -3M34 57l1 -1M39 67l5 -1M30 56l5 -1M40 55l5 -3M32 93l4 -2M75 93l5 -3M47 90l1 -2M26 77l1 -1M48 44l4 -3M73 5l1 -0M38 102l3 -3M98 37l4 -1M79 89l2 -2M9 98l2 -2M80 64l2 -1M72 35l4 -1M100 49l2 -0M86 74l3 -1M94 62l2 -0M11 36l2 -2M50 11l4 -0M96 0l4 -2M16 68l2 -2M89 43l2 -3M48 21l3 -0M37 20l1 -0M0 31l1 -2M17 34l3 -2M6 103l3 -0M16 65l2 -2M47 16l5 -1M81 24l5 -0M20 64l2 -3M71 98l5 -0M10 32l5 -2M8 102l1 -3M72 85l5 -1M59 26l5 -3M66 7l3 -2M36 61l1 -3M15 41l5 -2M38 1l5 -2M51 96l1 -2M64 61l2 -3M35 60l3 -1M62 35l2 -0M6 25l2 -3M90 84l2 -3M103 62l4 -1M56 43l2 -1M66 44l3 -3M100 43l3 -0M81 99l2 -0M10 54l1 -1M102 103l3 -3M75 47l2 -1M8 3l5 -3M71 93l3 -1M52 53l2 -1M66 44l3 -1M38 86l4 -1M54 69l3 -3M50 48l5 -2M74 45l2 -3M20 89l3 -3M17 54l1 -1M53 50l1 -3M87 5l1 -1M84 95l2 -0M42 102l3 -0M34 6l5 -1M20 6l1 -1M7 41l4 -0M76 24l1 -3M92 92l3 -0M10 67l1 -3M2 59l1 -3M94 75l5 -2M26 14l2 -1M46 93l3 -0M13 78l5 -0M62 83l3 -3M81 52l3 -0M6 92l4 -1M18 95l4 -0M58 71l4 -1M3 82l1 -1M41 84l4 -2M95 82l5 -1M7 102l5 -3M66 78l1 -3M101 87l1 -0M59 11l1 -2M83 71l5 -1M35 14l4 -3M68 91l2 -1M29 31l1 -1M45 66l5 -1M10 39l5 -3M34 42l1 -3M101 44l4 -2M27 7l2 -0M35 24l4 -2M94 35l5 -0M65 93l3 -1M38 79l1 -0M62 54l5 -3M6 50l3 -0M5 14l1 -0M55 28l3 -1M97 76l4 -3M88 84l5 -0M87 17l4 -3M100 81l3 -3M76 57l3 -3M97 90l1 -2M87 44l2 -2M62 97l4 -0M70 22l5 -2M56 9l5 -3M98 74l3 -0M54 70l5 -2M21 61l2 -3M50 99l3 -1M25 22l1 -2M2 24l1 -2M16 49l5 -2M70 98l4 -0M18 21l5 -2M57 31l2 -0M59 96l3 -1M80 29l3 -3M83 80l5 -0M69 42l1 -3M91 58l5 -1M16 8l2 -2M10 89l3 -1M48 40l1 -1M31 100l4 -2M47 67l1 -3M26 45l2 -0M71 53l5 -2M39 14l5 -2M33 49l1 -2M36 46l5 -3M54 90l2 -3M70 47l1 -1M80 49l3 -3M41 96l2 -3" fill="none" stroke="#72400d" strokeWidth="1.45" opacity="0.062" />
          <path d="M16 35l5 -3M93 34l3 -1M34 27l4 -2M70 47l4 -2M29 37l3 -2M76 52l1 -0M0 102l2 -1M58 48l1 -0M91 56l4 -0M76 73l2 -0M78 27l1 -2M82 103l5 -0M20 27l3 -0M40 30l3 -2M103 67l3 -1M37 66l1 -2M30 2l4 -3M78 91l2 -2M22 50l2 -2M103 37l1 -1M58 10l3 -0M54 87l2 -3M46 40l3 -0M39 40l3 -3M53 90l1 -3M103 83l3 -1M34 12l1 -0M91 76l2 -0M94 9l3 -2M49 40l3 -1M35 74l4 -3M45 42l3 -3M7 72l1 -2M40 55l2 -3M103 98l4 -0M42 98l4 -0M23 78l5 -0M20 35l2 -1M94 2l1 -2M54 88l5 -0M42 86l1 -0M45 69l3 -1M53 30l5 -3M42 13l2 -0M5 3l4 -3M1 34l4 -0M95 21l5 -1M43 78l5 -3M28 71l4 -3M40 68l1 -0M12 78l5 -3M68 80l1 -0M14 24l1 -2M78 21l1 -0M89 37l1 -1M2 55l2 -0M29 44l5 -1M14 33l1 -2M29 89l2 -3M63 38l3 -3M96 23l3 -3M47 102l2 -2M68 1l2 -0M23 24l2 -3M102 89l5 -3M94 9l5 -3M86 83l4 -1M82 50l5 -2M60 97l5 -1M15 100l2 -2M73 49l5 -0M2 4l5 -1M103 73l3 -1M2 93l1 -1M49 47l1 -1M66 36l5 -1M34 71l5 -0M22 36l1 -3M83 65l1 -3M50 49l5 -1M61 70l2 -3M78 28l2 -1M93 13l4 -0M24 30l4 -0M94 91l2 -3M26 46l5 -2M13 46l5 -3M48 54l1 -3M63 2l4 -2M98 66l3 -2M41 103l5 -2M98 56l3 -1M38 0l5 -2M29 64l5 -0M53 43l1 -3M45 40l4 -1M42 66l2 -1M33 72l2 -1M28 91l5 -3M86 10l1 -0M18 82l2 -1M2 103l2 -1M79 23l5 -0M22 6l3 -1M102 25l1 -2M40 27l1 -0M82 97l4 -3M92 46l2 -1M15 8l5 -0M40 8l1 -2M70 85l2 -1M63 19l4 -2M92 61l4 -0M86 103l3 -0M70 35l1 -3M39 60l3 -3M57 6l2 -1M95 31l1 -2M74 7l2 -2M38 9l5 -1M81 25l3 -2M80 12l3 -1M36 69l2 -2M3 48l4 -3M59 88l3 -0M13 78l5 -3M8 7l3 -0M94 59l3 -0M87 69l3 -3M74 20l3 -3M21 79l5 -0M31 71l5 -0M7 32l5 -2M77 0l2 -3M25 91l5 -1M49 90l5 -0M38 46l4 -2M41 77l5 -0M67 85l3 -0M19 29l5 -1M17 75l1 -0M69 0l5 -3M24 6l5 -2M52 7l2 -1M89 91l2 -0M1 65l3 -1M21 101l1 -1M74 90l2 -3M94 35l1 -1M44 69l5 -1M47 30l3 -1M9 52l5 -1M76 65l4 -3M93 15l3 -1M6 93l4 -2M23 29l5 -2M44 23l1 -0M26 46l3 -3M101 95l5 -1M35 28l3 -1M97 36l1 -0M3 3l5 -0M22 103l4 -2M48 95l4 -2M2 69l3 -0M66 5l1 -0M91 28l2 -1M4 98l5 -2M64 61l3 -3M52 87l2 -2M31 93l5 -0M87 3l2 -0M45 71l1 -0M22 64l1 -3M42 20l5 -2M65 87l1 -3M81 58l2 -3M81 4l4 -0M97 89l2 -2M10 22l2 -1M19 31l2 -1M51 50l2 -1M18 32l3 -1M48 4l3 -2M78 26l3 -3M66 100l3 -1M79 97l4 -2M90 61l2 -2M9 83l4 -0M13 28l1 -0M103 102l2 -2M71 17l3 -0M100 61l1 -3M62 66l2 -3M103 3l4 -2M32 80l4 -2M45 7l1 -3M97 35l2 -2M88 19l1 -1M80 72l3 -3M36 69l2 -0M103 95l5 -2M99 88l4 -0M96 94l3 -0M7 12l3 -1M37 60l5 -2M1 35l2 -0M41 87l2 -1M92 21l2 -2M38 21l5 -0M94 67l5 -0M10 43l2 -0M17 4l3 -2M17 82l1 -3M75 40l1 -3M61 32l2 -0M92 43l1 -2M11 47l4 -1M77 57l4 -3M22 30l3 -0M88 1l1 -0M17 57l2 -3M96 83l2 -1M15 65l2 -2M88 19l3 -2M24 60l3 -0M60 63l2 -0M38 49l5 -3M56 41l4 -3M65 42l1 -2M56 32l1 -2M15 22l2 -1M2 65l3 -0M7 46l4 -1M54 18l4 -1M81 31l1 -0M63 7l1 -0M85 30l1 -1M64 29l1 -2M3 48l4 -1M84 49l5 -1M86 89l4 -2M76 81l1 -0M73 37l2 -0M74 54l1 -3M16 100l1 -0M99 40l2 -3M4 96l4 -2M23 65l3 -0M9 102l2 -2M30 1l2 -3M57 91l5 -3M103 92l4 -1M39 87l2 -1M12 3l2 -1M82 14l3 -1M31 0l5 -1M92 7l5 -2M64 42l1 -3M102 60l3 -3" fill="none" stroke="#ffffff" strokeWidth="1.45" opacity="0.115" />
        </pattern>}
        <radialGradient id={ns + "cream"} gradientUnits="userSpaceOnUse" cx="87" cy="97" r="109">
          <stop offset="0" stopColor={look.body?tint(skin,0.52):"#fff4d9"} stopOpacity="1" />
          <stop offset=".32" stopColor={look.body?tint(skin,0.26):"#fce9ca"} stopOpacity="1" />
          <stop offset=".56" stopColor={look.body?tint(skin,0.05):"#f3d7ad"} stopOpacity="1" />
          <stop offset=".75" stopColor={look.body?tint(skin,-0.14):"#d7b486"} stopOpacity="1" />
          <stop offset=".92" stopColor={look.body?tint(skin,-0.31):"#b38b5c"} stopOpacity="1" />
          <stop offset="1" stopColor={look.body?tint(skin,-0.5):"#825b38"} stopOpacity="1" />
        </radialGradient>
        <linearGradient id={ns + "rim"} gradientUnits="userSpaceOnUse" x1="77" y1="45" x2="147" y2="210">
          <stop offset="0" stopColor="#70451c" stopOpacity="1" />
          <stop offset="0.3333333333333333" stopColor="#503617" stopOpacity="1" />
          <stop offset="0.6666666666666666" stopColor="#94612f" stopOpacity="1" />
          <stop offset="1" stopColor="#442814" stopOpacity="1" />
        </linearGradient>
        <radialGradient id={ns + "light"} gradientUnits="userSpaceOnUse" cx="90" cy="71" r="62">
          <stop offset="0" stopColor="#fff1b8" stopOpacity=".94" />
          <stop offset="1" stopColor="#fff1bf" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={ns + "soft"} gradientUnits="userSpaceOnUse" cx="0.02" cy="0" r="1">
          <stop offset="0" stopColor="#351c08" stopOpacity=".71" />
          <stop offset=".57" stopColor="#522c12" stopOpacity=".33" />
          <stop offset="1" stopColor="#512b0b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={ns + "bounce"} gradientUnits="userSpaceOnUse" cx="93" cy="171" r="42">
          <stop offset="0" stopColor="#fff3de" stopOpacity=".4" />
          <stop offset="1" stopColor="#fbe4bf" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={ns + "f1"} gradientUnits="userSpaceOnUse" cx="78" cy="205" r="23">
          <stop offset="0" stopColor={look.body?tint(skin,0.28):"#fff0cf"} stopOpacity="1" />
          <stop offset="0.3333333333333333" stopColor={look.body?tint(skin,0.04):"#e3be8a"} stopOpacity="1" />
          <stop offset="0.6666666666666666" stopColor={look.body?tint(skin,-0.28):"#b08659"} stopOpacity="1" />
          <stop offset="1" stopColor={look.body?tint(skin,-0.48):"#7d5834"} stopOpacity="1" />
        </radialGradient>
        <radialGradient id={ns + "f2"} gradientUnits="userSpaceOnUse" cx="142" cy="208" r="23">
          <stop offset="0" stopColor={look.body?tint(skin,0.28):"#fff0cf"} stopOpacity="1" />
          <stop offset="0.3333333333333333" stopColor={look.body?tint(skin,0.04):"#eacba3"} stopOpacity="1" />
          <stop offset="0.6666666666666666" stopColor={look.body?tint(skin,-0.28):"#b68c61"} stopOpacity="1" />
          <stop offset="1" stopColor={look.body?tint(skin,-0.48):"#795737"} stopOpacity="1" />
        </radialGradient>
        <radialGradient id={ns + "farArm"} gradientUnits="userSpaceOnUse" cx="49" cy="143" r="27">
          <stop offset="0" stopColor={look.body?tint(skin,0.29):"#fff5d6"} stopOpacity="1" />
          <stop offset=".42" stopColor={look.body?tint(skin,0.05):"#f6dbb4"} stopOpacity="1" />
          <stop offset=".7" stopColor={look.body?tint(skin,-0.12):"#c9a474"} stopOpacity="1" />
          <stop offset=".91" stopColor={look.body?tint(skin,-0.31):"#896342"} stopOpacity="1" />
          <stop offset="1" stopColor={look.body?tint(skin,-0.54):"#5a4227"} stopOpacity="1" />
        </radialGradient>
        <clipPath id={ns + "mask"}>
          <path d="M59.1 166.6C59.1 145.7 60.1 116.2 65.4 91.1C70.8 65.7 84.2 43.6 116 43.4C147.7 43.3 163.4 62.7 170.6 87.9C176.3 107.5 179.5 128.5 180 148.1C180.45 165.74 182.9 183.6 172.6 196.5C164.2 207 144.4 208.5 120.1 207.8C99.27 207.2 73 204.6 64.7 192.7C60.55 186.75 59.1 177.3 59.1 166.6Z" fill="#ffffff" />
        </clipPath>
        <radialGradient id={ns + "arm"} gradientUnits="userSpaceOnUse" cx="164" cy="135" r="49">
          <stop offset="0" stopColor={look.body?tint(skin,0.29):"#f5d4a7"} stopOpacity="1" />
          <stop offset=".36" stopColor={look.body?tint(skin,0.05):"#e1bd91"} stopOpacity="1" />
          <stop offset=".57" stopColor={look.body?tint(skin,-0.12):"#c6a47e"} stopOpacity="1" />
          <stop offset=".8" stopColor={look.body?tint(skin,-0.31):"#9d7a54"} stopOpacity="1" />
          <stop offset="1" stopColor={look.body?tint(skin,-0.54):"#664a2e"} stopOpacity="1" />
        </radialGradient>
        <linearGradient id={ns + "armedge"} gradientUnits="userSpaceOnUse" x1="154" y1="119" x2="182" y2="179">
          <stop offset="0" stopColor="#a67d4a" stopOpacity="0" />
          <stop offset=".35" stopColor="#825f3b" stopOpacity="1" />
          <stop offset=".74" stopColor="#4b321c" stopOpacity="1" />
          <stop offset="1" stopColor="#392619" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={ns + "smile"} gradientUnits="userSpaceOnUse" x1="106" y1="111" x2="106" y2="122">
          <stop offset="0" stopColor="#221606" stopOpacity="1" />
          <stop offset="0.5" stopColor="#462614" stopOpacity="1" />
          <stop offset="1" stopColor="#824320" stopOpacity="1" />
        </linearGradient>
        <radialGradient id={ns + "tongue"} gradientUnits="userSpaceOnUse" cx="105" cy="121" r="8">
          <stop offset="0" stopColor="#da8251" stopOpacity="1" />
          <stop offset="1" stopColor="#934221" stopOpacity="1" />
        </radialGradient>
        <radialGradient id={ns + "far-eye-iris"} gradientUnits="userSpaceOnUse" cx="83.4" cy="101.1" r="10.9">
          <stop offset="0" stopColor="#4a3825" stopOpacity="1" />
          <stop offset=".49" stopColor="#372817" stopOpacity="1" />
          <stop offset=".84" stopColor="#20170e" stopOpacity="1" />
          <stop offset="1" stopColor="#523118" stopOpacity="1" />
        </radialGradient>
        <radialGradient id={ns + "near-eye-iris"} gradientUnits="userSpaceOnUse" cx="128.3" cy="102.1" r="11.2">
          <stop offset="0" stopColor="#4a3825" stopOpacity="1" />
          <stop offset=".49" stopColor="#372817" stopOpacity="1" />
          <stop offset=".84" stopColor="#20170e" stopOpacity="1" />
          <stop offset="1" stopColor="#523118" stopOpacity="1" />
        </radialGradient>
        <radialGradient id={ns + "olive"} gradientUnits="userSpaceOnUse" cx="80" cy="141" r="65">
          <stop offset="0" stopColor={colors[0]} stopOpacity="1" />
          <stop offset=".4" stopColor={colors[1]} stopOpacity="1" />
          <stop offset=".69" stopColor={colors[2]} stopOpacity="1" />
          <stop offset=".96" stopColor={colors[3]} stopOpacity="1" />
          <stop offset="1" stopColor={colors[4]} stopOpacity="1" />
        </radialGradient>
        <linearGradient id={ns + "seam"} gradientUnits="userSpaceOnUse" x1="68" y1="121" x2="128" y2="188">
          <stop offset="0" stopColor={colors[5]} stopOpacity="1" />
          <stop offset="0.5" stopColor={colors[6]} stopOpacity="1" />
          <stop offset="1" stopColor={colors[7]} stopOpacity="1" />
        </linearGradient>
        <linearGradient id={ns + "leather"} gradientUnits="userSpaceOnUse" x1="77" y1="201" x2="78" y2="216">
          <stop offset="0" stopColor="#271909" stopOpacity="1" />
          <stop offset=".45" stopColor="#49321e" stopOpacity="1" />
          <stop offset=".68" stopColor="#715236" stopOpacity="1" />
          <stop offset="1" stopColor="#2f2316" stopOpacity="1" />
        </linearGradient>
        <radialGradient id={ns + "honey"} gradientUnits="userSpaceOnUse" cx="95" cy="33" r="68">
          <stop offset="0" stopColor="#ffe4a2" stopOpacity="1" />
          <stop offset=".34" stopColor="#e0ac5e" stopOpacity="1" />
          <stop offset=".66" stopColor="#ac712c" stopOpacity="1" />
          <stop offset="1" stopColor="#694222" stopOpacity="1" />
        </radialGradient>
        <radialGradient id={ns + "brim"} gradientUnits="userSpaceOnUse" cx="97" cy="58" r="75">
          <stop offset="0" stopColor="#ffe9a5" stopOpacity="1" />
          <stop offset=".33" stopColor="#e0a94e" stopOpacity="1" />
          <stop offset=".64" stopColor="#b37b32" stopOpacity="1" />
          <stop offset="1" stopColor="#6d4621" stopOpacity="1" />
        </radialGradient>
        <linearGradient id={ns + "under"} gradientUnits="userSpaceOnUse" x1="54" y1="77" x2="186" y2="94">
          <stop offset="0" stopColor="#70401e" stopOpacity="1" />
          <stop offset="0.5" stopColor="#301f10" stopOpacity="1" />
          <stop offset="1" stopColor="#603816" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={ns + "leaf"} gradientUnits="userSpaceOnUse" x1="-28" y1="-38" x2="25" y2="52">
          <stop offset="0" stopColor="#ccdc69" stopOpacity="1" />
          <stop offset="0.5" stopColor="#7e9937" stopOpacity="1" />
          <stop offset="1" stopColor="#3b5d25" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={ns + "tote"} gradientUnits="userSpaceOnUse" x1="477" y1="794" x2="822" y2="1099">
          <stop offset="0" stopColor="#fff1bf" stopOpacity="1" />
          <stop offset=".46" stopColor="#cdb777" stopOpacity="1" />
          <stop offset=".78" stopColor="#9c8550" stopOpacity="1" />
          <stop offset="1" stopColor="#716135" stopOpacity="1" />
        </linearGradient>
        <radialGradient id={ns + "orange"} gradientUnits="userSpaceOnUse" cx="665" cy="796" r="107">
          <stop offset="0" stopColor="#fff083" stopOpacity="1" />
          <stop offset=".46" stopColor="#f5a00e" stopOpacity="1" />
          <stop offset="1" stopColor="#a1480f" stopOpacity="1" />
        </radialGradient>
        <linearGradient id={ns + "bread"} gradientUnits="userSpaceOnUse" x1="436" y1="666" x2="571" y2="810">
          <stop offset="0" stopColor="#ffe094" stopOpacity="1" />
          <stop offset="0.5" stopColor="#d89429" stopOpacity="1" />
          <stop offset="1" stopColor="#884416" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={ns + "bottle"} gradientUnits="userSpaceOnUse" x1="487" y1="720" x2="633" y2="658">
          <stop offset="0" stopColor="#a6964d" stopOpacity="1" />
          <stop offset="0.3333333333333333" stopColor="#fff9cd" stopOpacity="1" />
          <stop offset="0.6666666666666666" stopColor="#f8dd8c" stopOpacity="1" />
          <stop offset="1" stopColor="#9b7630" stopOpacity="1" />
        </linearGradient>
<clipPath id={ns+"front"}><path d="M155.1 147C155.1 130.7 162.9 114.1 170.9 114.1C176.3 114.1 183.1 127.2 186.7 136.9C189.04 143.2 190.05 150.6 190.05 156.1C190.05 169.4 181.6 181.5 172.6 181.5C161.2 181.5 155.1 166.8 155.1 147Z"/></clipPath>
<clipPath id={ns+"far"}><path d="M64 119.6C57 119.6 46 142.2 46 156.4C46 164.6 50.9 171.2 57.8 171.2C64.6 171.2 68 163 68 148L68 127Z"/></clipPath>
{Array.from(shaders.values())}
 <clipPath id={ns+"bib"}><rect width="236" height="181"/></clipPath>
 </defs>
 {drawing}
    </svg>
  );
}
