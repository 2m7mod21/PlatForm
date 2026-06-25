// "use client";

// import React, { useEffect } from "react";
// import { Target, Award, CheckCircle2 } from "lucide-react";

// export function HomeAbout() {
//   useEffect(() => {
//     const countObserver = new IntersectionObserver(
//       (entries) => {
//         entries.forEach((entry) => {
//           if (!entry.isIntersecting) return;
//           const el = entry.target as HTMLElement;
//           const target = parseInt(el.dataset.count || "0");
//           if (!target) return;
//           let current = 0;
//           const step = Math.ceil(target / 60);
//           const timer = setInterval(() => {
//             current = Math.min(current + step, target);
//             el.textContent = "+" + current.toLocaleString("ar-EG");
//             if (current >= target) clearInterval(timer);
//           }, 25);
//           countObserver.unobserve(el);
//         });
//       },
//       { threshold: 0.5 }
//     );

//     document.querySelectorAll("[data-count]").forEach((el) => countObserver.observe(el));
//     return () => countObserver.disconnect();
//   }, []);

//   return (
//     <section className="about-section" id="about">
//       <div className="about-grid">
//         <div className="metrics-grid reveal">
//           <div className="metric-box">
//             <span className="metric-val" data-count="5000">٠</span>
//             <span className="metric-lab">طالب مسجّل</span>
//           </div>
//           <div className="metric-box">
//             <span className="metric-val" data-count="10">٠</span>
//             <span className="metric-lab">سنة خبرة</span>
//           </div>
//           <div className="metric-box">
//             <span className="metric-val">٩٨٪</span>
//             <span className="metric-lab">نسبة النجاح</span>
//           </div>
//           <div className="metric-box">
//             <span className="metric-val">٤.٩★</span>
//             <span className="metric-lab">تقييم الطلاب</span>
//           </div>

//           <div className="about-bio-card metric-span-2" style={{ background: 'rgba(59, 130, 246, 0.05)', borderColor: 'rgba(59, 130, 246, 0.2)' }}>
//             <h4 style={{ color: 'var(--accent)', fontWeight: 900, marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
//               <Target size={20} /> الرؤية التعليمية
//             </h4>
//             <p className="about-bio-p" style={{ fontSize: '1rem', margin: 0 }}>
//               نؤمن أن كل طالب لديه القدرة على النجاح إذا حصل على التوجيه الصحيح، ونسعى دائمًا لخلق بيئة تعليمية ممتعة تشجع على التفكير والإبداع.
//             </p>
//           </div>
//         </div>

//         <div className="about-content">
//           <div className="about-badge reveal">About Me</div>
//           <h2 className="section-title reveal" style={{ fontSize: '3rem', marginBottom: '30px' }}>من هو <span className="gradient-text">الأستاذ مسعود؟</span></h2>
//           <div className="about-bio-card reveal">
//             <p className="about-bio-p">
//               مسعود شوقي هو مدرس لغة عربية متميز يمتلك خبرة واسعة في تدريس المرحلة الثانوية. يتميز بأسلوبه السهل والبسيط في شرح المفاهيم المعقدة، مما يساعد الطلاب على الفهم السريع وتحقيق نتائج متميزة.
//             </p>

//             <div style={{ marginTop: '20px', borderTop: '1px solid var(--border)', paddingTop: '20px' }}>
//               <div className="info-item"><Award size={18} /> <span>بكالوريوس علوم وتربية – قسم اللغة العربية</span></div>
//               <div className="info-item"><CheckCircle2 size={18} /> <span>دبلوم مهني في طرق التدريس الحديثة</span></div>
//             </div>
//           </div>

//           <div className="subject-tags reveal" style={{ marginTop: '20px' }}>
//             <h4 style={{ fontSize: '1.1rem', fontWeight: 900, marginBottom: '15px', color: 'var(--text)' }}>المهارات والخبرات:</h4>
//             <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
//               {["تبسيط المعلومات", "استخدام التكنولوجيا", "إدارة الوقت", "تحفيز الطلاب", "علوم اللغة العربية"].map(tag => (
//                 <span key={tag} className="subject-tag" style={{ padding: '8px 16px', fontSize: '0.85rem', fontWeight: 800 }}>{tag}</span>
//               ))}
//             </div>
//           </div>
//         </div>
//       </div>
//     </section>
//   );
// }
