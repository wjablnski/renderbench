CREATE TABLE "build_stats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_hash" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"environment" jsonb NOT NULL,
	"routes" jsonb NOT NULL,
	CONSTRAINT "build_stats_content_hash_unique" UNIQUE("content_hash")
);
--> statement-breakpoint
CREATE TABLE "experiments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_hash" text NOT NULL,
	"name" text NOT NULL,
	"seed" bigint NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"config" jsonb NOT NULL,
	"environment" jsonb NOT NULL,
	"interruptions" jsonb NOT NULL,
	CONSTRAINT "experiments_content_hash_unique" UNIQUE("content_hash")
);
--> statement-breakpoint
CREATE TABLE "measurements" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"run_id" uuid NOT NULL,
	"index" integer NOT NULL,
	"round" integer NOT NULL,
	"position" integer NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"duration_ms" double precision NOT NULL,
	"lcp" double precision,
	"cls" double precision,
	"fcp" double precision,
	"ttfb" double precision,
	"inp" double precision,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"experiment_id" uuid NOT NULL,
	"strategy" text NOT NULL,
	"page" text NOT NULL,
	"network_profile" text NOT NULL,
	"cpu_slowdown" double precision NOT NULL,
	"latency_ms" integer NOT NULL,
	"cache_mode" text NOT NULL,
	CONSTRAINT "runs_combination_unique" UNIQUE("experiment_id","strategy","page","network_profile","cpu_slowdown","latency_ms","cache_mode")
);
--> statement-breakpoint
ALTER TABLE "measurements" ADD CONSTRAINT "measurements_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_experiment_id_experiments_id_fk" FOREIGN KEY ("experiment_id") REFERENCES "public"."experiments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "measurements_run_id_index" ON "measurements" USING btree ("run_id");