
export type Difficulty = 'Fácil' | 'Media' | 'Difícil';
export type Cuisine = 'Nacional (Española)' | 'Internacional';
export type TrainingGoal = 'Pérdida de peso' | 'Ganancia muscular' | 'Mantenimiento' | 'Energía / Rendimiento';
export type Sex = 'Hombre' | 'Mujer' | 'Otro';
export type Budget = 'Económico' | 'Estándar' | 'Premium';
export type MealType = 'Desayuno' | 'Comida' | 'Merienda' | 'Cena';
export type DayStatus = 'normal' | 'sobras' | 'fuera';

export interface UserPhysicalInfo {
  sex: Sex;
  weight: number;
  height: number;
  bodyFat?: number;
}

export interface DayOverride {
  lunch: DayStatus;
  dinner: DayStatus;
}

export interface AdvancedOptions {
  budget?: Budget;
  dietaryRestrictions?: string[];
  equipment?: string[];
  mealType?: MealType;
  specificIngredients?: string[];
}

export interface RecipeRequest {
  timeLimit: number;
  difficulty: Difficulty;
  isHealthy: boolean;
  goal: TrainingGoal;
  cuisine: Cuisine;
  servings: number;
  physicalInfo: UserPhysicalInfo;
  advancedOptions: AdvancedOptions;
}

export interface WeeklyMenuRequest extends RecipeRequest {
  dayOverrides: Record<string, DayOverride>;
  startingDay: string;
  specialNotes?: string;
}

export interface Ingredient {
  item: string;
  amount: string;
}

export interface RecipeResponse {
  title: string;
  description: string;
  prepTime: number;
  difficulty: Difficulty;
  isHealthy: boolean;
  servings: number;
  caloriesPerServing: number;
  macrosPerServing: {
    protein: number;
    carbs: number;
    fat: number;
  };
  ingredients: Ingredient[];
  steps: string[];
  tips: string[];
}

export interface DayPlan {
  day: string;
  breakfast: string;
  lunch: { 
    title: string; 
    type: DayStatus; 
    batchCook?: boolean;
    linkedToTitle?: string; 
  };
  dinner: { 
    title: string; 
    type: DayStatus; 
    batchCook?: boolean;
    linkedToTitle?: string; 
  };
  snack: string;
}

export interface ShoppingCategory {
  category: string;
  items: string[];
}

export interface WeeklyMenuResponse {
  week: DayPlan[];
  shoppingList: ShoppingCategory[];
  nutritionSummary: string;
  recipes: RecipeResponse[];
}
