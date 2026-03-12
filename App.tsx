
import React, { useState } from 'react';
import { Layout } from './components/Layout';
import { Difficulty, Cuisine, TrainingGoal, RecipeRequest, RecipeResponse, Sex, Budget, MealType, WeeklyMenuRequest, WeeklyMenuResponse, DayOverride, DayStatus } from './types';
import { generateRecipe, generateWeeklyMenu, replaceWeeklyRecipe } from './services/geminiService';
import { RecipeDisplay } from './components/RecipeDisplay';
import { WeeklyMenuDisplay } from './components/WeeklyMenuDisplay';
import { IngredientChip } from './components/IngredientChip';

type AppMode = 'single' | 'weekly';

const DAYS_OF_WEEK = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

const App: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [isReplacing, setIsReplacing] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<RecipeResponse | null>(null);
  const [weeklyMenu, setWeeklyMenu] = useState<WeeklyMenuResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<AppMode>('single');
  
  const [showPhysical, setShowPhysical] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Common Config
  const [time, setTime] = useState<number>(30);
  const [difficulty, setDifficulty] = useState<Difficulty>('Media');
  const [healthy, setHealthy] = useState(true);
  const [goal, setGoal] = useState<TrainingGoal>('Mantenimiento');
  const [cuisine, setCuisine] = useState<Cuisine>('Nacional (Española)');
  const [servings, setServings] = useState<number>(2);
  
  // Weekly Menu Specific
  const [startingDay, setStartingDay] = useState<string>('Lunes');
  const [dayOverrides, setDayOverrides] = useState<Record<string, DayOverride>>(
    DAYS_OF_WEEK.reduce((acc, day) => ({ ...acc, [day]: { lunch: 'normal', dinner: 'normal' } }), {})
  );
  const [specialNotes, setSpecialNotes] = useState("");

  // Physical profile
  const [sex, setSex] = useState<Sex>('Hombre');
  const [weight, setWeight] = useState<number>(70);
  const [height, setHeight] = useState<number>(175);
  const [bodyFat, setBodyFat] = useState<number | undefined>(undefined);

  // Advanced options
  const [budget, setBudget] = useState<Budget>('Estándar');
  const [mealType, setMealType] = useState<MealType | 'Cualquiera'>('Cualquiera');
  const [restrictions, setRestrictions] = useState("");
  const [equipment, setEquipment] = useState("");
  const [specificIngredients, setSpecificIngredients] = useState<string[]>([]);
  const [specInp, setSpecInp] = useState("");

  const toggleDayStatus = (day: string, meal: 'lunch' | 'dinner', current: DayStatus) => {
    const next: DayStatus = current === 'normal' ? 'sobras' : current === 'sobras' ? 'fuera' : 'normal';
    setDayOverrides({
      ...dayOverrides,
      [day]: { ...dayOverrides[day], [meal]: next }
    });
  };

  const handleAddSpecific = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (specInp.trim() && !specificIngredients.includes(specInp.trim())) {
      setSpecificIngredients([...specificIngredients, specInp.trim()]);
      setSpecInp("");
    }
  };

  const getReorderedDays = () => {
    const startIndex = DAYS_OF_WEEK.indexOf(startingDay);
    if (startIndex === -1) return DAYS_OF_WEEK;
    return [...DAYS_OF_WEEK.slice(startIndex), ...DAYS_OF_WEEK.slice(0, startIndex)];
  };

  const buildBaseParams = (): RecipeRequest => ({
    timeLimit: time,
    difficulty,
    isHealthy: healthy,
    goal,
    cuisine,
    servings,
    physicalInfo: { sex, weight, height, bodyFat },
    advancedOptions: {
      budget,
      dietaryRestrictions: restrictions ? restrictions.split(",").map(s => s.trim()) : [],
      equipment: equipment ? equipment.split(",").map(s => s.trim()) : [],
      mealType: mode === 'weekly' ? undefined : (mealType === 'Cualquiera' ? undefined : mealType),
      specificIngredients
    }
  });

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    setRecipe(null);
    setWeeklyMenu(null);
    
    const baseParams = buildBaseParams();

    try {
      if (mode === 'single') {
        const result = await generateRecipe(baseParams);
        setRecipe(result);
      } else {
        const result = await generateWeeklyMenu({
          ...baseParams,
          dayOverrides,
          startingDay,
          specialNotes
        });
        setWeeklyMenu(result);
      }
    } catch (err: any) {
      console.error(err);
      setError("No pudimos conectar con GastroAI. Por favor, revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  const handleReplaceRecipe = async (titleToReplace: string) => {
    if (!weeklyMenu) return;

    const norm = (s: string) => (s || "").toLowerCase().trim();
    const targetNorm = norm(titleToReplace);

    const recipesList = weeklyMenu.recipes || [];
    const officialRecipe = recipesList.find(r => norm(r.title) === targetNorm);
    const officialTitle = officialRecipe ? officialRecipe.title : titleToReplace;

    setIsReplacing(officialTitle);
    setError(null);

    try {
      const { newRecipe, updatedShoppingList } = await replaceWeeklyRecipe(weeklyMenu, officialTitle, buildBaseParams());
      
      const updatedMenu: WeeklyMenuResponse = {
        ...weeklyMenu,
        shoppingList: updatedShoppingList,
        recipes: recipesList.map(r => 
          norm(r.title) === targetNorm ? newRecipe : r
        ),
        week: weeklyMenu.week.map(day => ({
          ...day,
          lunch: (norm(day.lunch.title) === targetNorm || norm(day.lunch.linkedToTitle) === targetNorm)
            ? { ...day.lunch, title: newRecipe.title, linkedToTitle: day.lunch.type === 'sobras' ? newRecipe.title : undefined } 
            : day.lunch,
          dinner: (norm(day.dinner.title) === targetNorm || norm(day.dinner.linkedToTitle) === targetNorm)
            ? { ...day.dinner, title: newRecipe.title, linkedToTitle: day.dinner.type === 'sobras' ? newRecipe.title : undefined } 
            : day.dinner,
        }))
      };

      setWeeklyMenu(updatedMenu);
    } catch (err) {
      console.error(err);
      setError("Error al sincronizar el cambio en el plan semanal. Inténtalo de nuevo.");
    } finally {
      setIsReplacing(null);
    }
  };

  const StatusLabel = ({ status }: { status: DayStatus }) => {
    if (status === 'sobras') return <span className="text-amber-600 font-bold">Sobras</span>;
    if (status === 'fuera') return <span className="text-slate-400 font-bold">Fuera</span>;
    return <span className="text-emerald-600 font-bold">Menu</span>;
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-10 pb-20">
        <section className="text-center space-y-3">
          <h2 className="text-4xl md:text-5xl font-serif text-slate-800 tracking-tight">GastroAI</h2>
          <p className="text-slate-500 text-sm max-w-lg mx-auto leading-relaxed">
            Personalización gastronómica inteligente basada en tus objetivos y preferencias.
          </p>
        </section>

        <div className="flex justify-center">
          <div className="bg-slate-100 p-1.5 rounded-2xl flex shadow-inner">
            <button 
              onClick={() => setMode('single')} 
              className={`px-8 py-2.5 rounded-xl text-sm font-bold transition-all ${mode === 'single' ? 'bg-white shadow text-orange-600' : 'text-slate-500'}`}
            >
              Receta Individual
            </button>
            <button 
              onClick={() => setMode('weekly')} 
              className={`px-8 py-2.5 rounded-xl text-sm font-bold transition-all ${mode === 'weekly' ? 'bg-white shadow text-orange-600' : 'text-slate-500'}`}
            >
              Menú Semanal
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-8 shadow-sm border border-slate-100">
            <div className="grid md:grid-cols-2 gap-12">
              <div className="space-y-8">
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b border-slate-50 pb-2">Preferencias Principales</h3>
                
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">Tiempo Máximo por plato: {time} min</label>
                    <input type="range" min="10" max="120" step="5" value={time} onChange={(e) => setTime(Number(e.target.value))} className="w-full accent-orange-500" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Dificultad</label>
                      <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as any)} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2 text-sm">
                        <option>Fácil</option><option>Media</option><option>Difícil</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Raciones</label>
                      <input type="number" min="1" value={servings} onChange={(e) => setServings(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2 text-sm" />
                    </div>
                  </div>
                </div>

                {mode === 'weekly' && (
                  <div className="space-y-4 pt-4 border-t border-slate-50">
                    <div className="flex items-center justify-between mb-2">
                       <p className="text-xs font-bold text-slate-500">Configura tu semana</p>
                       <div className="flex items-center gap-2">
                         <label className="text-[10px] font-black text-slate-400 uppercase">Empieza el:</label>
                         <select 
                            value={startingDay} 
                            onChange={(e) => setStartingDay(e.target.value)}
                            className="bg-white border border-slate-200 rounded-lg text-[10px] px-2 py-1 outline-none"
                         >
                            {DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}
                         </select>
                       </div>
                    </div>
                    
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-2 custom-scrollbar">
                      {getReorderedDays().map(day => (
                        <div key={day} className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
                          <span className="text-xs font-bold text-slate-700">{day}</span>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => toggleDayStatus(day, 'lunch', dayOverrides[day].lunch)}
                              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[10px] flex flex-col items-center min-w-[60px]"
                            >
                              <span className="opacity-50">Comida</span>
                              <StatusLabel status={dayOverrides[day].lunch} />
                            </button>
                            <button 
                              onClick={() => toggleDayStatus(day, 'dinner', dayOverrides[day].dinner)}
                              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[10px] flex flex-col items-center min-w-[60px]"
                            >
                              <span className="opacity-50">Cena</span>
                              <StatusLabel status={dayOverrides[day].dinner} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tipo de Cocina</label>
                  <select value={cuisine} onChange={(e) => setCuisine(e.target.value as any)} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2 text-sm">
                    <option>Nacional (Española)</option><option>Internacional</option>
                  </select>
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b border-slate-50 pb-2">Salud y Objetivos</h3>
                <div className="grid grid-cols-1 gap-2">
                  {(['Pérdida de peso', 'Ganancia muscular', 'Mantenimiento', 'Energía / Rendimiento'] as TrainingGoal[]).map((g) => (
                    <button 
                      key={g} 
                      onClick={() => setGoal(g)} 
                      className={`px-4 py-3 rounded-2xl text-xs font-bold border text-left transition-all ${goal === g ? 'bg-slate-900 border-slate-900 text-white shadow-lg scale-[1.02]' : 'bg-white border-slate-100 text-slate-500 hover:border-orange-200'}`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-3 bg-emerald-50 p-5 rounded-2xl cursor-pointer border border-emerald-100 hover:bg-emerald-100 transition-colors">
                  <input type="checkbox" checked={healthy} onChange={() => setHealthy(!healthy)} className="w-5 h-5 accent-emerald-600" />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-emerald-900 uppercase">Enfoque Saludable</span>
                    <span className="text-[10px] text-emerald-700">Priorizar ingredientes naturales y técnica ligera</span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
            <button onClick={() => setShowPhysical(!showPhysical)} className="w-full px-8 py-5 flex items-center justify-between hover:bg-slate-50 transition-colors">
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                <span className="font-bold text-slate-700 text-sm">Perfil Antropométrico</span>
              </div>
              <svg className={`w-4 h-4 transition-transform ${showPhysical ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
            </button>
            {showPhysical && (
              <div className="px-8 pb-8 grid grid-cols-2 md:grid-cols-4 gap-4 animate-in slide-in-from-top-2">
                <div><label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Sexo</label>
                  <select value={sex} onChange={(e) => setSex(e.target.value as any)} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-sm"><option>Hombre</option><option>Mujer</option><option>Otro</option></select>
                </div>
                <div><label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Peso (kg)</label>
                  <input type="number" value={weight} onChange={(e) => setWeight(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-sm" />
                </div>
                <div><label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Altura (cm)</label>
                  <input type="number" value={height} onChange={(e) => setHeight(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-sm" />
                </div>
                <div><label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Grasa %</label>
                  <input type="number" value={bodyFat || ""} onChange={(e) => setBodyFat(Number(e.target.value))} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-sm" placeholder="Opcional" />
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
            <button onClick={() => setShowAdvanced(!showAdvanced)} className="w-full px-8 py-5 flex items-center justify-between hover:bg-slate-50 transition-colors">
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
                <span className="font-bold text-slate-700 text-sm">Ingredientes Específicos y Avanzado</span>
              </div>
              <svg className={`w-4 h-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
            </button>
            {showAdvanced && (
              <div className="px-8 pb-8 space-y-8 animate-in slide-in-from-top-2">
                <div className="bg-orange-50/50 p-6 rounded-3xl border border-orange-100 space-y-5">
                  <p className="text-[10px] font-black text-orange-500 uppercase tracking-widest">¿Qué ingredientes quieres incluir sí o sí?</p>
                  
                  <form onSubmit={handleAddSpecific} className="flex bg-white border border-orange-100 rounded-2xl overflow-hidden focus-within:ring-2 focus-within:ring-orange-200 transition-all shadow-sm">
                    <input 
                      type="text" 
                      value={specInp} 
                      onChange={(e) => setSpecInp(e.target.value)} 
                      placeholder="Ej: Aguacate, Pollo..." 
                      className="flex-1 min-w-0 bg-transparent px-3 md:px-5 py-3.5 text-sm outline-none placeholder:text-slate-300" 
                    />
                    <button 
                      type="submit"
                      className="flex-shrink-0 bg-orange-600 text-white px-3 md:px-6 py-3.5 text-[10px] md:text-xs font-bold hover:bg-orange-700 transition-colors active:scale-95 whitespace-nowrap"
                    >
                      Incluir
                    </button>
                  </form>

                  <div className="flex flex-wrap gap-2">
                    {specificIngredients.length === 0 ? (
                      <p className="text-[10px] text-slate-400 italic">No has añadido ingredientes específicos aún.</p>
                    ) : (
                      specificIngredients.map(ing => (
                        <IngredientChip key={ing} label={ing} onRemove={() => setSpecificIngredients(specificIngredients.filter(i => i !== ing))} />
                      ))
                    )}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  {mode === 'single' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Momento del día</label>
                      <select value={mealType} onChange={(e) => setMealType(e.target.value as any)} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2 text-sm">
                        <option>Cualquiera</option><option>Desayuno</option><option>Comida</option><option>Merienda</option><option>Cena</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Presupuesto</label>
                    <div className="flex gap-2">
                      {['Económico', 'Estándar', 'Premium'].map(b => (
                        <button key={b} onClick={() => setBudget(b as any)} className={`flex-1 py-2 text-[10px] font-bold border rounded-lg transition-all ${budget === b ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-400 border-slate-100'}`}>{b}</button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <input type="text" placeholder="Restricciones (Sin lactosa, Alergia nueces...)" value={restrictions} onChange={(e) => setRestrictions(e.target.value)} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-100" />
                  <input type="text" placeholder="Equipamiento (Robot de cocina, Horno, Airfryer...)" value={equipment} onChange={(e) => setEquipment(e.target.value)} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-100" />
                  
                  {mode === 'weekly' && (
                    <textarea 
                      value={specialNotes} 
                      onChange={(e) => setSpecialNotes(e.target.value)} 
                      placeholder="Instrucciones adicionales para tu semana (Ej: El miércoles tengo cena familiar, ponme algo ligero el martes...)" 
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-sm h-32 outline-none focus:ring-2 focus:ring-orange-100 resize-none" 
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center gap-6 pt-6">
          <button 
            disabled={loading} 
            onClick={handleSubmit} 
            className="group relative bg-slate-900 text-white px-20 py-6 rounded-full font-bold text-xl hover:bg-orange-600 transition-all disabled:opacity-50 shadow-2xl active:scale-95 overflow-hidden"
          >
            {loading ? (
              <div className="flex items-center gap-3">
                <svg className="animate-spin h-6 w-6 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <span>Generando Plan...</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span>{mode === 'single' ? 'Generar Receta' : 'Diseñar Menú Semanal'}</span>
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
              </div>
            )}
          </button>
          {error && (
            <div className="bg-red-50 text-red-700 px-6 py-3 rounded-2xl border border-red-100 flex items-center gap-3 animate-bounce">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              <span className="text-sm font-bold">{error}</span>
            </div>
          )}
        </div>

        <div className="pt-10">
          {!loading && recipe && <RecipeDisplay recipe={recipe} />}
          {!loading && weeklyMenu && (
            <WeeklyMenuDisplay 
              menu={weeklyMenu} 
              onReplaceRecipe={handleReplaceRecipe}
              isReplacing={isReplacing}
            />
          )}
        </div>
      </div>
    </Layout>
  );
};

export default App;
