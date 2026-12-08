export interface Nutrients { calories: number; protein: number; fat: number; carbohydrates: number }
export interface Product extends Nutrients {
  id: number; name: string; category: string; fiber: number; price: number; portion: number;
  barcode?: string; imageUrl?: string; dataSource: string; isDemo: boolean; allergens: string;
}
export interface Profile {
  age: number; gender: string; height: number; currentWeight: number; targetWeight: number;
  activityLevel: number; goal: string; budget: number; foodPreferences: string; allergies: string;
  intolerances: string; meals: number; weeklyActivityGoal: number; protectedContext: boolean; aiConsent: boolean;
}
export interface Targets extends Nutrients { bmr: number; tdee: number; bmi: number; water: number; personalized: boolean }
export interface User { id: number; fullName: string; email: string; role: string; isDemo?: boolean }
export interface MealItem { id: number; date: string; mealType: number; productId: number; name: string; quantityGrams: number; totals: Nutrients }
export interface WaterLog { id: number; date: string; amountMl: number }
export interface WeightLog { id: number; date: string; weight: number }
export interface ActivityLog { id: number; date: string; activityType: string; duration: number; caloriesBurned: number; steps: number }
export interface Ingredient { productId: number; name: string; grams: number; price: number }
export interface Recipe extends Nutrients { id: number; name: string; description: string; instructions: string; cookingTime: number; imageUrl: string; price: number; ingredients: Ingredient[] }
export interface PlanItem { id: number; date: string; mealType: number; recipe: Recipe }
export interface Plan { id: number; startDate: string; days: number; items: PlanItem[] }
export interface ShoppingItem { id: number; name: string; quantity: number; price: number; isPurchased: boolean }
export interface ChatSession { id: number; title: string }
export interface ChatMessage { role: string; message: string; suggestions: Product[] }
export interface Notice { id: number; title: string; message: string; isRead: boolean }
export interface AdminSummary { users: number; products: number; recipes: number; plans: number; aiRequests: number; aiErrors: number; aiEnabled: boolean }

