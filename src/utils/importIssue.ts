/** Severity used by the report modal to style each row. */
type IssueLevel = "error" | "warning";

export interface ValidationIssue {
	/** Zero-based index of the entry in the source array; -1 for top-level issues. */
	index: number;
	/** Best-effort label for the offending entry (id / displayName / "#index"). */
	entryLabel: string;
	/** Optional dotted field path (e.g. "icon.weight"). */
	field?: string;
	level: IssueLevel;
	/** i18n key from the `import.err.*` / `import.warn.*` namespace. */
	messageKey: string;
	/** i18n interpolation params. */
	params?: Record<string, string | number>;
}

/** A problem of one entry, before its place in the file is written on it. */
export type EntryIssue = Omit<ValidationIssue, "index" | "entryLabel">;
export type PushIssue = (issue: EntryIssue) => void;
