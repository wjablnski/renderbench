-- Feature 009: run_aggregates gains TBT. Same definition as 0001, one more metric.
DROP MATERIALIZED VIEW "run_aggregates";
--> statement-breakpoint
-- REQ-DB-002: n, median, p75 and IQR per run and metric. percentile_cont interpolates linearly between order
-- statistics, the same definition as quantile() in @renderbench/core. Refreshed after every upload.
CREATE MATERIALIZED VIEW "run_aggregates" AS
SELECT
	r."id" AS "run_id",
	r."experiment_id",
	m."metric",
	count(*)::integer AS "n",
	percentile_cont(0.5) WITHIN GROUP (ORDER BY m."value") AS "median",
	percentile_cont(0.75) WITHIN GROUP (ORDER BY m."value") AS "p75",
	percentile_cont(0.75) WITHIN GROUP (ORDER BY m."value")
		- percentile_cont(0.25) WITHIN GROUP (ORDER BY m."value") AS "iqr"
FROM "runs" r
JOIN "measurements" ms ON ms."run_id" = r."id"
CROSS JOIN LATERAL (
	VALUES ('lcp', ms."lcp"), ('fcp', ms."fcp"), ('ttfb', ms."ttfb"), ('cls', ms."cls"), ('inp', ms."inp"), ('tbt', ms."tbt")
) AS m("metric", "value")
WHERE m."value" IS NOT NULL
GROUP BY r."id", r."experiment_id", m."metric";
--> statement-breakpoint
-- A unique index makes REFRESH ... CONCURRENTLY possible, so the dashboard can read while an upload refreshes.
CREATE UNIQUE INDEX "run_aggregates_run_metric" ON "run_aggregates" ("run_id", "metric");
--> statement-breakpoint
CREATE INDEX "run_aggregates_experiment" ON "run_aggregates" ("experiment_id");
