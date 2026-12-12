import { useState } from "react";

// Preview build trigger after Cloudflare preview-branch allowlist update.
const CDN = "https://cdn.jsdelivr.net/gh/0GithubDoN/Avatar-CDN@main/avatars/";
const AVATARS = [
  "1_01.png","1_02.png","1_03.png",
  "2_01.png","2_02.png","2_03.png",
  "3_01.png","3_02.png","3_03.png",
  "4_01.png","4_02.png","4_03.png",
  "5_01.png","5_02.png","5_03.png",
  "6_01.png","6_02.png","6_03.png",
  "7_01.png","7_02.png","7_03.png",
  "8_01.png","8_02.png","8_03.png",
  "9_01.png","9_02.png","9_03.png",
  "10_01.png","10_02.png","10_03.png",
];

export default function AvatarGalleryPreview() {
  const [selected, setSelected] = useState(AVATARS[0]);
  const selectedUrl = CDN + selected;
  return (
    <main dir="rtl" style={{minHeight:"100vh",background:"linear-gradient(145deg,#f8f8f4,#f1f3eb 55%,#fff)",padding:"24px 16px 48px",color:"#283126",fontFamily:"inherit"}}>
      <div style={{maxWidth:920,margin:"0 auto"}}>
        <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:22}}>
          <a href="/account/?demo=1#profile" style={{color:"#526044",textDecoration:"none",fontSize:14}}>العودة إلى معاينة الحساب ←</a>
          <span style={{fontSize:12,color:"#66705d",border:"1px solid #dce2d3",borderRadius:999,padding:"7px 11px",background:"#ffffffb8"}}>معاينة مستقلة · بدون تسجيل دخول</span>
        </header>
        <section style={{background:"#ffffffd9",border:"1px solid #e3e8dc",borderRadius:24,padding:"22px 18px",boxShadow:"0 14px 38px #26351a0d",marginBottom:20}}>
          <div style={{display:"flex",alignItems:"center",gap:18,flexWrap:"wrap"}}>
            <div style={{width:112,height:112,borderRadius:"50%",overflow:"hidden",background:"#f0f1eb",border:"4px solid #fff",boxShadow:"0 0 0 1px #dfe5d7,0 8px 24px #29351b18",flexShrink:0}}>
              <img src={selectedUrl} alt={"الأفاتار المختار "+selected} style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}} />
            </div>
            <div style={{flex:"1 1 220px"}}>
              <p style={{margin:"0 0 6px",fontSize:12,color:"#78836d"}}>صورة الحساب المختارة للمعاينة</p>
              <h1 style={{fontSize:24,lineHeight:1.35,margin:"0 0 8px",fontWeight:750}}>اختار أفاتارك</h1>
              <p style={{fontSize:14,lineHeight:1.8,color:"#697263",margin:"0 0 12px"}}>30 صورة أصلية من مكتبة Avatar CDN. اضغط على أي صورة حتى تشوفها بحجم أكبر.</p>
              <code dir="ltr" style={{fontSize:12,color:"#697263",background:"#f4f6f0",padding:"6px 9px",borderRadius:8,display:"inline-block"}}>{selected}</code>
            </div>
          </div>
        </section>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,margin:"0 2px 12px"}}>
          <h2 style={{fontSize:17,margin:0}}>مجموعة الأفاتارات</h2>
          <span style={{fontSize:12,color:"#78836d"}}>30 صورة · روابط CDN مباشرة</span>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(88px,1fr))",gap:11}}>
          {AVATARS.map((filename,index)=>{
            const active = selected===filename;
            return <button key={filename} type="button" onClick={()=>setSelected(filename)} aria-pressed={active} aria-label={"اختيار الأفاتار "+(index+1)} style={{position:"relative",border:active?"2px solid #788c53":"1px solid #e1e6da",borderRadius:17,padding:7,background:active?"#f2f6e9":"#fff",boxShadow:active?"0 0 0 3px #91a66a24":"0 4px 14px #26351a0a",cursor:"pointer",minWidth:0}}>
              <img src={CDN+filename} alt={"أفاتار "+(index+1)} loading={index>11?"lazy":"eager"} style={{display:"block",width:"100%",aspectRatio:"1",objectFit:"cover",borderRadius:11}} />
              <span style={{display:"block",fontSize:10,color:"#77816c",paddingTop:5}}>{String(index+1).padStart(2,"0")}</span>
              {active&&<span aria-hidden="true" style={{position:"absolute",top:10,left:10,width:19,height:19,borderRadius:"50%",background:"#71884b",color:"#fff",fontSize:12,lineHeight:"19px"}}>✓</span>}
            </button>;
          })}
        </div>
        <footer style={{marginTop:22,padding:"14px 16px",borderRadius:14,background:"#f0f3e9",color:"#66715d",fontSize:12,lineHeight:1.9}}>
          هذه معاينة فقط: الاختيار يبقى داخل الصفحة ولا يُحفظ بحساب أو قاعدة بيانات. الصور تُحمّل مباشرة من jsDelivr من دون تنزيلها أو إعادة رفعها إلى دولمة.
          <div style={{marginTop:5}}>المصدر والترخيص: <a href="https://github.com/0GithubDoN/Avatar-CDN" target="_blank" rel="noreferrer" style={{color:"#526b38"}}>Avatar CDN على GitHub</a>.</div>
        </footer>
      </div>
    </main>
  );
}
