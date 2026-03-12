
import React from 'react';
import { RecipeResponse } from '../types';

interface RecipeDisplayProps {
  recipe: RecipeResponse;
}

export const RecipeDisplay: React.FC<RecipeDisplayProps> = ({ recipe }) => {
  if (!recipe) return null;

  return (
    <div className="bg-white rounded-3xl shadow-xl overflow-hidden animate-in slide-in-from-bottom-4 duration-500">
      <div className="h-48 bg-gradient-to-r from-orange-400 to-amber-500 flex items-center justify-center p-8 relative">
        <div className="absolute top-4 right-6 bg-white/20 backdrop-blur-md rounded-full px-3 py-1 text-xs text-white font-bold uppercase tracking-wider">
          {recipe.servings} {recipe.servings === 1 ? 'Ración' : 'Raciones'}
        </div>
        <div className="text-center text-white">
          <h2 className="text-3xl font-serif mb-2">{recipe.title}</h2>
          <div className="flex gap-4 justify-center text-sm font-medium opacity-90">
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              {recipe.prepTime} min
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              {recipe.difficulty}
            </span>
            {recipe.isHealthy && (
              <span className="bg-white/20 px-2 py-0.5 rounded text-xs uppercase tracking-wider">Saludable</span>
            )}
          </div>
        </div>
      </div>

      <div className="p-8 grid md:grid-cols-3 gap-8">
        <div className="md:col-span-1 space-y-8">
          <div>
            <div className="flex justify-between items-baseline border-b pb-2 mb-4">
              <h3 className="text-lg font-bold text-slate-800">Nutrición</h3>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Por ración</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-50 p-3 rounded-xl text-center">
                <p className="text-[10px] text-slate-500 uppercase">Calorías</p>
                <p className="text-xl font-bold text-slate-800">{recipe.caloriesPerServing}</p>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl text-center">
                <p className="text-[10px] text-slate-500 uppercase">Proteína</p>
                <p className="text-xl font-bold text-orange-600">{recipe.macrosPerServing?.protein || 0}g</p>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl text-center">
                <p className="text-[10px] text-slate-500 uppercase">Carbos</p>
                <p className="text-lg font-semibold text-slate-800">{recipe.macrosPerServing?.carbs || 0}g</p>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl text-center">
                <p className="text-[10px] text-slate-500 uppercase">Grasas</p>
                <p className="text-lg font-semibold text-slate-800">{recipe.macrosPerServing?.fat || 0}g</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold text-slate-800 mb-4 border-b pb-2">Ingredientes ({recipe.servings} r.)</h3>
            <ul className="space-y-2">
              {recipe.ingredients && recipe.ingredients.map((ing, i) => (
                <li key={i} className="flex justify-between text-sm py-1 border-b border-slate-50 last:border-0">
                  <span className="text-slate-700 font-medium">{ing.item}</span>
                  <span className="text-slate-400">{ing.amount}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="md:col-span-2 space-y-8">
          <div>
            <h3 className="text-lg font-bold text-slate-800 mb-4">Descripción</h3>
            <p className="text-slate-600 leading-relaxed italic">{recipe.description}</p>
          </div>

          <div>
            <h3 className="text-lg font-bold text-slate-800 mb-6">Instrucciones de Preparación</h3>
            <div className="space-y-6">
              {recipe.steps && recipe.steps.map((step, i) => (
                <div key={i} className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                    {i + 1}
                  </div>
                  <p className="text-slate-700 leading-relaxed pt-1">{step}</p>
                </div>
              ))}
            </div>
          </div>

          {recipe.tips && recipe.tips.length > 0 && (
            <div className="bg-amber-50 p-6 rounded-2xl">
              <h3 className="text-sm font-bold text-amber-800 uppercase tracking-widest mb-3 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                Consejos del Chef
              </h3>
              <ul className="list-disc list-inside space-y-1 text-amber-900 text-sm">
                {recipe.tips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
