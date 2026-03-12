
import React, { useState, useRef, useEffect } from 'react';
import { WeeklyMenuResponse, RecipeResponse } from '../types';
import { RecipeDisplay } from './RecipeDisplay';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface WeeklyMenuDisplayProps {
  menu: WeeklyMenuResponse;
  onReplaceRecipe: (title: string) => Promise<void>;
  isReplacing: string | null;
}

const MealBadge = ({ type, batchCook, linkedTo }: { type: 'normal' | 'sobras' | 'fuera', batchCook?: boolean, linkedTo?: string }) => {
  return (
    <div className="flex flex-wrap gap-1 mt-1 print:mt-0.5">
      {type === 'sobras' && <span className="text-[8px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-black uppercase border border-amber-200">Aprovechamiento {linkedTo ? `de ${linkedTo}` : ''}</span>}
      {type === 'fuera' && <span className="text-[8px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-black uppercase">Restaurante</span>}
      {batchCook && <span className="text-[8px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded font-black uppercase border border-indigo-200">¡Cocinar Extra!</span>}
    </div>
  );
};

export const WeeklyMenuDisplay: React.FC<WeeklyMenuDisplayProps> = ({ menu, onReplaceRecipe, isReplacing }) => {
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeResponse | null>(null);
  const [showFullPlan, setShowFullPlan] = useState(false);
  const [downloadingPDF, setDownloadingPDF] = useState(false);
  const [pdfSuccess, setPdfSuccess] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);

  const handleDownloadPDF = async () => {
    if (!pdfRef.current) return;
    setDownloadingPDF(true);
    setPdfSuccess(false);

    try {
      // Create a new PDF instance
      const doc = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      // Get all sections marked for PDF
      const sections = pdfRef.current.querySelectorAll('.pdf-page-export');
      
      if (sections.length === 0) {
        throw new Error('No se encontraron secciones para exportar.');
      }
      
      for (let i = 0; i < sections.length; i++) {
        const section = sections[i] as HTMLElement;
        
        const canvas = await html2canvas(section, {
          scale: 1.5, // Reduced scale to prevent memory issues and missing sections
          useCORS: true,
          logging: false,
          backgroundColor: '#ffffff',
          windowWidth: 800,
          onclone: (clonedDoc) => {
            const images = clonedDoc.getElementsByTagName('img');
            for (let i = 0; i < images.length; i++) {
              images[i].style.display = 'block';
            }
          }
        });

        // Small delay between sections to prevent browser freezing and missing pages
        await new Promise(resolve => setTimeout(resolve, 200));

        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        const imgWidth = 210;
        const pageHeight = 297;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight;
        let position = 0;

        // Add first page of this section
        // Only add a new page if it's not the very first section
        if (i > 0) doc.addPage();
        
        doc.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
        heightLeft -= pageHeight;

        // If the section is longer than one page, add more pages
        // We use a larger threshold (10mm) to avoid blank pages from small overflows or margins
        while (heightLeft > 10) {
          position = heightLeft - imgHeight;
          doc.addPage();
          doc.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
          heightLeft -= pageHeight;
        }
      }

      // Add Page Numbers
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(
          `GastroAI - Plan Maestro | Página ${i} de ${totalPages}`,
          105,
          290,
          { align: 'center' }
        );
      }

      doc.save(`GastroAI-Plan-Maestro-${new Date().toISOString().split('T')[0]}.pdf`);
      setDownloadingPDF(false);
      setPdfSuccess(true);
      setTimeout(() => setPdfSuccess(false), 5000);
    } catch (err) {
      console.error('Error generating PDF:', err);
      setDownloadingPDF(false);
      alert('Hubo un error al generar el PDF. Por favor, inténtalo de nuevo.');
    }
  };

  const norm = (s: string) => (s || "").toLowerCase().trim();

  const handleRecipeClick = (title: string) => {
    if (!menu.recipes) return;
    const targetNorm = norm(title);
    const recipe = menu.recipes.find(r => norm(r.title) === targetNorm);
    if (recipe) setSelectedRecipe(recipe);
  };

  const renderMeal = (meal: { title: string; type: string; batchCook?: boolean; linkedToTitle?: string }, isSmall = true) => {
    if (meal.type === 'fuera') return <div className="opacity-40"><p className={isSmall ? "text-[10px] italic" : "text-sm italic"}>Comida libre</p></div>;

    const isRecipeReplacing = isReplacing && norm(meal.title) === norm(isReplacing);

    return (
      <div className="space-y-1 relative group">
        <div className="flex items-start justify-between gap-2">
          <button onClick={() => handleRecipeClick(meal.title)} className="text-left group w-full hover:text-orange-600 print:pointer-events-none">
            <p className={`${isSmall ? 'text-[11px]' : 'text-sm'} font-bold text-slate-800 leading-tight group-hover:underline ${isRecipeReplacing ? 'opacity-30' : ''}`}>
              {meal.title}
            </p>
          </button>
          {meal.type === 'normal' && !isRecipeReplacing && isSmall && (
            <button onClick={(e) => { e.stopPropagation(); onReplaceRecipe(meal.title); }} className="opacity-0 group-hover:opacity-100 p-1 bg-slate-100 rounded-full text-slate-400 hover:text-orange-600 transition-all print:hidden">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            </button>
          )}
          {isRecipeReplacing && <div className="animate-spin h-3 w-3 border-2 border-orange-500 border-t-transparent rounded-full flex-shrink-0" />}
        </div>
        <MealBadge type={meal.type as any} batchCook={meal.batchCook} linkedTo={meal.linkedToTitle} />
      </div>
    );
  };

  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-6">
      {/* Dashboard de Control */}
      <div className="bg-[#0f172a] rounded-[2.5rem] p-10 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-orange-500/10 rounded-full blur-[120px] -mr-40 -mt-40 pointer-events-none"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-3">
            <h2 className="text-4xl md:text-5xl font-serif">Plan Semanal <span className="text-orange-400">GastroAI</span></h2>
            <p className="text-slate-400 text-sm max-w-xl italic">"{menu.nutritionSummary}"</p>
          </div>
          <button 
            onClick={() => setShowFullPlan(true)} 
            className="bg-orange-500 hover:bg-orange-600 text-white px-10 py-5 rounded-full text-base font-bold flex items-center gap-3 transition-all shadow-xl shadow-orange-950/20 active:scale-95"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
            Ver Plan Maestro Completo
          </button>
        </div>
      </div>
      
      {/* Vista Rápida de la Semana */}
      <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
        {menu.week.map((day, idx) => (
          <div key={idx} className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex flex-col gap-3 hover:shadow-md transition-shadow">
            <h3 className="font-black text-[10px] text-slate-800 border-b pb-1 uppercase tracking-widest flex justify-between">
              {day.day}
              <span className="text-orange-500 font-bold">{idx + 1}</span>
            </h3>
            <div className="space-y-3 flex-1">
              <div><p className="text-[8px] font-black text-slate-300 uppercase">Desayuno</p><p className="text-[10px] text-slate-600 leading-tight">{day.breakfast}</p></div>
              <div><p className="text-[8px] font-black text-slate-300 uppercase">Comida</p>{renderMeal(day.lunch)}</div>
              <div><p className="text-[8px] font-black text-slate-300 uppercase">Cena</p>{renderMeal(day.dinner)}</div>
              <div className="pt-1 border-t"><p className="text-[8px] font-black text-slate-300 uppercase">Snack</p><p className="text-[9px] text-slate-400 italic">{day.snack}</p></div>
            </div>
          </div>
        ))}
      </div>

      {/* Visor de Plan Maestro (Full HTML Overlay) */}
      {showFullPlan && (
        <div className="fixed inset-0 z-[100] bg-white overflow-y-auto animate-in slide-in-from-bottom duration-500 print:relative print:overflow-visible">
          {/* Header del Plan Maestro (Hidden on Print) */}
          <div className="sticky top-0 bg-white/90 backdrop-blur-md border-b border-slate-100 z-50 px-8 py-4 flex items-center justify-between shadow-sm print:hidden">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white font-black text-xl">G</div>
              <div>
                <h1 className="text-lg font-serif text-slate-800 leading-none">GastroAI Plan Maestro</h1>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Visor Editorial e Impresión</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={handleDownloadPDF} 
                disabled={downloadingPDF}
                className="bg-orange-600 text-white px-8 py-4 rounded-full text-sm font-black uppercase tracking-widest hover:bg-orange-700 transition-all flex items-center gap-3 shadow-xl shadow-orange-500/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {downloadingPDF ? (
                  <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full" />
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                )}
                {downloadingPDF ? 'Generando...' : 'Descargar PDF Maestro'}
              </button>
              <button 
                onClick={() => setShowFullPlan(false)} 
                className="w-12 h-12 rounded-full border border-slate-200 flex items-center justify-center text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-all"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          </div>

          {/* Contenido Editorial del Plan (Optimizado para Exportación) */}
          <div ref={pdfRef} className="bg-slate-100 min-h-screen">
            
            {/* PÁGINA 1: PORTADA EDITORIAL */}
            <div className="pdf-page-export bg-slate-900 text-white p-20 flex flex-col justify-between overflow-hidden relative">
              <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-orange-500/10 rounded-full blur-[150px] -mr-40 -mt-40"></div>
              
              <div className="relative z-10 space-y-12">
                <div className="w-24 h-24 bg-orange-500 rounded-[2.5rem] flex items-center justify-center text-white font-black text-5xl shadow-2xl transform -rotate-6">G</div>
                <div className="space-y-6">
                  <div className="inline-block bg-orange-500/20 px-4 py-2 rounded-full border border-orange-500/30">
                    <span className="text-xs font-black text-orange-400 uppercase tracking-[0.5em]">Edición Coleccionista</span>
                  </div>
                  <h1 className="text-8xl font-serif leading-[0.9] tracking-tighter">Plan Maestro<br/><span className="text-orange-500 italic">Gastronómico</span></h1>
                  <p className="text-xl text-slate-400 font-light max-w-xl leading-relaxed">
                    "{menu.nutritionSummary}"
                  </p>
                </div>
              </div>

              <div className="relative z-10 grid grid-cols-2 gap-20 border-t border-white/10 pt-20">
                <div className="space-y-2">
                  <p className="text-[10px] font-black text-orange-500 uppercase tracking-[0.4em]">Preparado para</p>
                  <p className="text-2xl font-serif">Gourmet Inteligente</p>
                </div>
                <div className="space-y-2">
                  <p className="text-[10px] font-black text-orange-500 uppercase tracking-[0.4em]">Fecha de Emisión</p>
                  <p className="text-2xl font-serif">{new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                </div>
              </div>

              <div className="absolute bottom-20 right-20 opacity-10">
                <p className="text-[180px] font-serif leading-none select-none">2026</p>
              </div>
            </div>

            {/* PÁGINA 2: AGENDA SEMANAL (Compactada) */}
            <div className="pdf-page-export bg-white p-12 space-y-8">
              <div className="flex items-end justify-between border-b-4 border-slate-900 pb-4">
                <div>
                  <h2 className="text-3xl font-serif text-slate-900">01. Agenda Semanal</h2>
                  <p className="text-[10px] font-black text-orange-500 uppercase tracking-widest mt-1">Planificación Estratégica</p>
                </div>
                <span className="text-slate-300 font-serif italic text-lg">Siete días de equilibrio</span>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                {menu.week.map((day, idx) => (
                  <div key={idx} className="bg-slate-50 p-4 rounded-[1.5rem] border border-slate-100 space-y-3">
                    <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                      <span className="text-lg font-black text-slate-900">{idx + 1}</span>
                      <h4 className="font-serif text-lg text-slate-800">{day.day}</h4>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      <div className="flex gap-2">
                        <span className="text-[7px] font-black text-slate-400 uppercase w-10 pt-1">Desayuno</span>
                        <p className="text-[10px] text-slate-700 font-medium flex-1 leading-tight">{day.breakfast}</p>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-[7px] font-black text-slate-400 uppercase w-10 pt-1">Almuerzo</span>
                        <div className="flex-1">
                          <p className="text-[11px] text-slate-900 font-bold leading-tight">{day.lunch.title}</p>
                          {day.lunch.type === 'sobras' && <span className="text-[6px] text-amber-600 font-bold uppercase">Aprovechamiento</span>}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-[7px] font-black text-slate-400 uppercase w-10 pt-1">Cena</span>
                        <div className="flex-1">
                          <p className="text-[11px] text-slate-900 font-bold leading-tight">{day.dinner.title}</p>
                          {day.dinner.type === 'sobras' && <span className="text-[6px] text-amber-600 font-bold uppercase">Aprovechamiento</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PÁGINA 3: LISTA DE LA COMPRA (REDiseñada) */}
            <div className="pdf-page-export bg-white p-16 space-y-12">
              <div className="flex items-end justify-between border-b-4 border-slate-900 pb-6">
                <div>
                  <h2 className="text-4xl font-serif text-slate-900">02. Lista de la Compra</h2>
                  <p className="text-xs font-black text-orange-500 uppercase tracking-widest mt-2">Logística y Despensa</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase">Categorizado por Pasillos</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                {menu.shoppingList.map((cat, i) => (
                  <div key={i} className="bg-slate-50 p-4 rounded-3xl border border-slate-100 space-y-3 break-inside-avoid">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-4 bg-orange-500 rounded-full"></div>
                      <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-widest">{cat.category}</h4>
                    </div>
                    <ul className="grid grid-cols-1 gap-1">
                      {cat.items.map((item, j) => (
                        <li key={j} className="flex gap-2 text-[9px] text-slate-700 items-start">
                          <div className="w-2.5 h-2.5 border border-slate-300 rounded-sm flex-shrink-0 mt-0.5"></div>
                          <span className="leading-tight">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              
              <div className="mt-auto pt-12 border-t border-slate-100 flex justify-between items-center">
                <p className="text-[10px] text-slate-400 italic">Consejo GastroAI: Compra productos de temporada para un mejor sabor y nutrición.</p>
                <div className="flex gap-2">
                  <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                  <div className="w-3 h-3 bg-slate-900 rounded-full"></div>
                  <div className="w-3 h-3 bg-slate-200 rounded-full"></div>
                </div>
              </div>
            </div>

            {/* PÁGINAS DE RECETAS (Una por página) */}
            {menu.recipes && menu.recipes.map((r, i) => (
              <div key={i} className="pdf-page-export bg-white p-16 space-y-10">
                <div className="flex items-start justify-between border-b-4 border-slate-900 pb-8">
                  <div className="space-y-2">
                    <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.3em]">Receta {i + 1} de {menu.recipes.length}</span>
                    <h2 className="text-5xl font-serif text-slate-900 leading-tight">{r.title}</h2>
                  </div>
                  <div className="bg-slate-900 text-white p-4 rounded-2xl text-center min-w-[100px]">
                    <p className="text-[8px] font-black uppercase tracking-widest opacity-60">Tiempo</p>
                    <p className="text-lg font-bold">{r.prepTime} min</p>
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-12">
                  <div className="col-span-4 space-y-8">
                    <div className="bg-orange-50 p-8 rounded-[2.5rem] space-y-6">
                      <h5 className="text-xs font-black text-orange-600 uppercase tracking-widest border-b border-orange-200 pb-2">Ingredientes</h5>
                      <ul className="space-y-3">
                        {r.ingredients && r.ingredients.map((ing, idx) => (
                          <li key={idx} className="text-xs text-slate-700 flex gap-2">
                            <span className="text-orange-500">•</span>
                            {ing.amount} {ing.item}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="bg-slate-50 p-8 rounded-[2.5rem] space-y-4">
                      <h5 className="text-xs font-black text-slate-900 uppercase tracking-widest border-b border-slate-200 pb-2">Dificultad</h5>
                      <p className="text-xs text-slate-600 font-medium capitalize">{r.difficulty}</p>
                    </div>
                  </div>

                  <div className="col-span-8 space-y-8">
                    <div className="space-y-6">
                      <h5 className="text-xs font-black text-slate-900 uppercase tracking-widest border-b-2 border-slate-100 pb-2">Preparación Paso a Paso</h5>
                      <div className="space-y-6">
                        {r.steps && r.steps.map((step, idx) => (
                          <div key={idx} className="flex gap-6">
                            <span className="text-2xl font-serif text-orange-200 italic flex-shrink-0 w-8">{idx + 1}</span>
                            <p className="text-sm text-slate-700 leading-relaxed">{step}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    {r.tips && r.tips.length > 0 && (
                      <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-10">
                          <svg className="w-12 h-12" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2L1 21h22L12 2zm0 3.45l8.15 14.1H3.85L12 5.45zM11 16h2v2h-2v-2zm0-7h2v5h-2V9z"/></svg>
                        </div>
                        <h5 className="text-[10px] font-black text-orange-400 uppercase tracking-widest mb-3">Consejo del Chef</h5>
                        <p className="text-xs italic leading-relaxed text-slate-300">{r.tips[0]}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pop-up de descarga de PDF / Éxito */}
      {(downloadingPDF || pdfSuccess) && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white rounded-[3rem] p-12 shadow-2xl text-center space-y-8 max-w-md mx-4 border border-slate-100 relative overflow-hidden">
            {pdfSuccess && (
              <div className="absolute top-0 left-0 w-full h-2 bg-emerald-500 animate-in slide-in-from-left duration-1000"></div>
            )}
            
            <div className="relative w-24 h-24 mx-auto">
              {downloadingPDF ? (
                <>
                  <div className="absolute inset-0 border-4 border-orange-100 rounded-full"></div>
                  <div className="absolute inset-0 border-4 border-orange-500 rounded-full border-t-transparent animate-spin"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <svg className="w-10 h-10 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                  </div>
                </>
              ) : (
                <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center animate-in zoom-in duration-500">
                  <svg className="w-12 h-12 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                </div>
              )}
            </div>
            
            <div className="space-y-3">
              <h3 className="text-2xl font-serif text-slate-800">
                {downloadingPDF ? 'Generando tu PDF Maestro' : '¡Descarga Completada!'}
              </h3>
              <p className="text-slate-500 text-base leading-relaxed">
                {downloadingPDF 
                  ? 'Estamos maquetando tu plan semanal con alta fidelidad. Cada sección se está organizando en páginas independientes para una lectura perfecta.'
                  : 'Tu plan GastroAI ya está listo en tu dispositivo. ¡Disfruta de tu semana gastronómica!'}
              </p>
            </div>

            {pdfSuccess && (
              <button 
                onClick={() => setPdfSuccess(false)}
                className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold hover:bg-slate-800 transition-colors"
              >
                Entendido
              </button>
            )}
          </div>
        </div>
      )}

      {/* Modal de Receta Individual (Hidden when showFullPlan is active) */}
      {selectedRecipe && !showFullPlan && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-slate-900/90 backdrop-blur-xl" onClick={() => setSelectedRecipe(null)}></div>
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white rounded-[3rem] p-6 shadow-2xl custom-scrollbar border border-white/20">
            <button onClick={() => setSelectedRecipe(null)} className="absolute top-6 right-6 z-20 w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 hover:rotate-90 transition-all">✕</button>
            <RecipeDisplay recipe={selectedRecipe} />
          </div>
        </div>
      )}

      <style>{`
        /* Estilos específicos para la exportación a PDF */
        .pdf-page-export {
          width: 800px !important;
          min-height: 1131px !important; /* Proporción A4 mínima */
          background-color: #ffffff !important;
          color: #0f172a !important;
          margin: 0 !important;
          padding: 60px !important;
          box-sizing: border-box !important;
          display: flex !important;
          flex-direction: column !important;
          position: relative !important;
        }

        .pdf-page-export::after {
          content: "GastroAI - Tu Chef Inteligente • Plan Maestro Personalizado";
          position: absolute;
          bottom: 20px;
          left: 60px;
          font-size: 7px;
          color: #cbd5e1;
          text-transform: uppercase;
          letter-spacing: 0.2em;
          font-weight: 900;
        }

        /* Forzar visibilidad de textos y colores */
        .pdf-page-export * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }

        .pdf-page-export h1, .pdf-page-export h2, .pdf-page-export h4 {
          color: #0f172a !important;
        }

        .pdf-page-export .text-white,
        .pdf-page-export .bg-slate-900 *,
        .pdf-page-export .bg-orange-500 *,
        .pdf-page-export .bg-orange-600 * {
          color: #ffffff !important;
        }

        .pdf-page-export .bg-slate-50 { background-color: #f8fafc !important; }
        .pdf-page-export .bg-orange-50 { background-color: #fff7ed !important; }
        .pdf-page-export .bg-slate-900 { background-color: #0f172a !important; }
        .pdf-page-export .bg-orange-500 { background-color: #f97316 !important; }

        @media print {
          body { display: none; }
        }
        
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
      `}</style>
    </div>
  );
};
