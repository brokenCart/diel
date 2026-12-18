ALTER TABLE "water_logs" ADD COLUMN "edited_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "food_logs" ADD COLUMN "edited_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "exercise_logs" ADD COLUMN "edited_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "sleep_logs" ADD COLUMN "edited_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "reminder_schedules" ADD COLUMN "slot" text NOT NULL;--> statement-breakpoint
ALTER TABLE "reminder_schedules" ADD COLUMN "last_occurrence" text;--> statement-breakpoint
CREATE INDEX "water_logs_user_updated_idx" ON "water_logs" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "food_logs_user_updated_idx" ON "food_logs" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "exercise_logs_user_updated_idx" ON "exercise_logs" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "sleep_logs_user_updated_idx" ON "sleep_logs" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "push_subscriptions_user_idx" ON "push_subscriptions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reminder_schedules_user_slot_idx" ON "reminder_schedules" USING btree ("user_id","slot");