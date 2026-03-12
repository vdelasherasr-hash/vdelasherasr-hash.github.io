
import { GoogleGenAI, Type } from "@google/genai";
import { RecipeRequest, RecipeResponse, WeeklyMenuRequest, WeeklyMenuResponse, ShoppingCategory } from "../types";

const getPhysicalContext = (info: any) => `
  Información física del usuario: 
  - Sexo: ${info.sex}, Peso: ${info.weight}kg, Altura: ${info.height}cm
  ${info.bodyFat ? `- Grasa: ${info.bodyFat}%` : ''}
`;

const getAdvancedContext = (opt: any) => `
  Preferencias avanzadas:
  - Ingredientes: ${opt.specificIngredients?.join(", ") || 'Cualquiera'}
  - Presupuesto: ${opt.budget || 'Estándar'}
  - Restricciones: ${opt.dietaryRestrictions?.join(", ") || 'Ninguna'}
`;

const RECIPE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    prepTime: { type: Type.NUMBER },
    difficulty: { type: Type.STRING },
    isHealthy: { type: Type.BOOLEAN },
    servings: { type: Type.NUMBER },
    caloriesPerServing: { type: Type.NUMBER },
    macrosPerServing: {
      type: Type.OBJECT,
      properties: { protein: { type: Type.NUMBER }, carbs: { type: Type.NUMBER }, fat: { type: Type.NUMBER } },
      required: ["protein", "carbs", "fat"]
    },
    ingredients: {
      type: Type.ARRAY,
      items: { type: Type.OBJECT, properties: { item: { type: Type.STRING }, amount: { type: Type.STRING } }, required: ["item", "amount"] }
    },
    steps: { type: Type.ARRAY, items: { type: Type.STRING } },
    tips: { type: Type.ARRAY, items: { type: Type.STRING } }
  },
  required: ["title", "description", "prepTime", "difficulty", "ingredients", "steps", "macrosPerServing", "servings"]
};

export const generateRecipe = async (params: RecipeRequest): Promise<RecipeResponse> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Crea una receta Michelin/Nutricional: ${params.cuisine}, ${params.difficulty}, ${params.timeLimit}min. Objetivo: ${params.goal}. Para ${params.servings} raciones. ${getPhysicalContext(params.physicalInfo)} ${getAdvancedContext(params.advancedOptions)}. Calcula macros por ración.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: { responseMimeType: "application/json", responseSchema: RECIPE_SCHEMA as any }
  });
  return JSON.parse(response.text) as RecipeResponse;
};

export const generateWeeklyMenu = async (params: WeeklyMenuRequest): Promise<WeeklyMenuResponse> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const overrides = Object.entries(params.dayOverrides).map(([d, s]) => `${d}: Comida=${s.lunch}, Cena=${s.dinner}`).join("; ");

  const prompt = `
    Genera un MENÚ SEMANAL DE 7 DÍAS PREMIUM.
    
    ESTRUCTURA TEMPORAL:
    - La semana DEBE empezar el día: ${params.startingDay}.
    - Genera los 7 días siguiendo la secuencia cronológica real empezando por ese día.
    
    REGLAS ESTRICTAS DE SOBRAS (Aprovechamiento):
    1. Una comida marcada como 'sobras' debe estar vinculada obligatoriamente a un plato 'batchCook' cocinado PREVIAMENTE en la secuencia de esta semana (entre 1 y 4 días antes).
    2. REPETICIÓN: Cada plato 'batchCook' solo debe repetirse como 'sobras' UNA VEZ como máximo en toda la semana.
    3. EXCEPCIÓN: Solo si el número de huecos de 'sobras' en el plan es mayor que el de 'batchCook', se permite que un plato se repita en dos días distintos de sobras.
    4. VINCULACIÓN: Usa 'linkedToTitle' con el título exacto del plato original.
    5. RACIONES: El campo 'servings' del plato original debe sumar: (raciones por persona * número de días totales que se consume el plato).
    
    REGLA DE RECETAS:
    6. DEBES incluir en el array 'recipes' el objeto completo de CADA receta única mencionada en el plan semanal (lunch y dinner). Si una receta se usa varias veces, solo inclúyela una vez en el array 'recipes'.
    
    REGLA DE LISTA DE COMPRA:
    7. LISTA DE COMPRA EXHAUSTIVA: La 'shoppingList' debe incluir ABSOLUTAMENTE TODOS los ingredientes necesarios de TODAS las recetas generadas. Consolídalos por categorías.
    
    Plan solicitado: ${overrides}. 
    ${getPhysicalContext(params.physicalInfo)} 
    ${getAdvancedContext(params.advancedOptions)}.
    Notas: ${params.specialNotes || ''}
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          week: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                day: { type: Type.STRING },
                breakfast: { type: Type.STRING },
                lunch: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, type: { type: Type.STRING }, batchCook: { type: Type.BOOLEAN }, linkedToTitle: { type: Type.STRING } }, required: ["title", "type"] },
                dinner: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, type: { type: Type.STRING }, batchCook: { type: Type.BOOLEAN }, linkedToTitle: { type: Type.STRING } }, required: ["title", "type"] },
                snack: { type: Type.STRING }
              },
              required: ["day", "breakfast", "lunch", "dinner", "snack"]
            }
          },
          shoppingList: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { category: { type: Type.STRING }, items: { type: Type.ARRAY, items: { type: Type.STRING } } }, required: ["category", "items"] } },
          recipes: { type: Type.ARRAY, items: RECIPE_SCHEMA as any },
          nutritionSummary: { type: Type.STRING }
        },
        required: ["week", "shoppingList", "recipes", "nutritionSummary"]
      }
    }
  });
  return JSON.parse(response.text) as WeeklyMenuResponse;
};

export const replaceWeeklyRecipe = async (currentMenu: WeeklyMenuResponse, oldTitle: string, params: RecipeRequest) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const norm = (s: string) => (s || "").toLowerCase().trim();
  const targetNorm = norm(oldTitle);

  const otherRecipes = (currentMenu.recipes || []).filter(r => norm(r.title) !== targetNorm);
  
  let occurrences = 0;
  currentMenu.week.forEach(d => {
    if (norm(d.lunch.title) === targetNorm || norm(d.lunch.linkedToTitle) === targetNorm) occurrences++;
    if (norm(d.dinner.title) === targetNorm || norm(d.dinner.linkedToTitle) === targetNorm) occurrences++;
  });
  const totalRaciones = params.servings * (occurrences || 1);

  const prompt = `
    Reemplaza la receta "${oldTitle}" en el menú actual. 
    Genera una nueva receta para ${totalRaciones} raciones totales.
    
    IMPORTANTE: La nueva 'updatedShoppingList' debe ser la lista de la compra COMPLETA para TODO el menú semanal, incluyendo los ingredientes de la nueva receta Y los ingredientes de las recetas que se mantienen: ${JSON.stringify(otherRecipes.map(r => r.title))}.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          newRecipe: RECIPE_SCHEMA as any,
          updatedShoppingList: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { category: { type: Type.STRING }, items: { type: Type.ARRAY, items: { type: Type.STRING } } }, required: ["category", "items"] } }
        },
        required: ["newRecipe", "updatedShoppingList"]
      }
    }
  });
  return JSON.parse(response.text) as { newRecipe: RecipeResponse, updatedShoppingList: ShoppingCategory[] };
};
