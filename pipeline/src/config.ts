import { SUMMARY_CUTOFF } from "@cq/schemas";

/** Pipeline settings. Changing any of these is a reviewed change, like content. */
export const config = {
  changelogRepo: "anthropics/claude-code",
  changelogPath: "CHANGELOG.md",
  npmPackage: "@anthropic-ai/claude-code",
  /** Version of the drafting instructions (`draft-summary` skill); recorded in every summary. */
  summaryPromptVersion: "draft-summary-v3",
  /**
   * Releases get summaries newest first. One review PR holds at most this many releases and
   * about this many change items, whichever comes first (ADRs 0008, 0010).
   */
  backfillBatchSize: 20,
  backfillBatchItems: 500,
  /**
   * Only releases published on or after this date get summaries (ADR 0013). Older ones keep
   * the "summary coming" card; an older summary that already exists is still redrafted when
   * its source changes.
   */
  summaryCutoff: SUMMARY_CUTOFF,
  /** The single branch the daily run updates; see docs/decisions/0006-pipeline-pull-requests.md. */
  ingestBranch: "bot/ingest",
  /** The feature bot's branch and its limit of new features per run (ADR 0019). */
  featureBranch: "bot/features",
  featureBatchSize: 3,
  /** Index of the Claude Code docs, used to find pages no feature cites (ADR 0019). */
  docsIndexUrl: "https://code.claude.com/docs/llms.txt",
  /**
   * Doc pages reviewed as not being a feature of their own (guides, references, setup and
   * troubleshooting). The feature bot never proposes them; add a page here to stop it doing so.
   */
  notFeaturePages: [
    "overview",
    "quickstart",
    "how-claude-code-works",
    "features-overview",
    "claude-directory",
    "prompt-caching",
    "prompt-library",
    "best-practices",
    "platforms",
    "web-quickstart",
    "desktop-quickstart",
    "mcp-quickstart",
    "troubleshoot-install",
    "troubleshooting",
    "debug-your-config",
    "errors",
    "admin-setup",
    "setup",
    "authentication",
    "feature-availability",
    "costs",
    "security",
    "data-usage",
    "zero-data-retention",
    "hipaa-setup",
    "communications-kit",
    "champion-kit",
    "settings-reference",
    "settings-example",
    "auto-mode-classifier-billing",
    "terminal-config",
    "cli-reference",
    "commands",
    "env-vars",
    "tools-reference",
    "interactive-mode",
    "glossary",
    "legal-and-compliance",
  ] as readonly string[],
} as const;
