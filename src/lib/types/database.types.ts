/**
 * Placeholder database types for Supabase.
 *
 * Regenerate once database tables are created:
 *   bunx --bun supabase gen types typescript --local > src/lib/types/database.types.ts
 */
export type Json =
	| string
	| number
	| boolean
	| null
	| { [key: string]: Json | undefined }
	| Json[];

export type Database = {
	public: {
		Tables: Record<string, never>;
		Views: Record<string, never>;
		Functions: Record<string, never>;
		Enums: Record<string, never>;
		CompositeTypes: Record<string, never>;
	};
};
