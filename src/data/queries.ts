/** KQL for the Lake searches. Each function returns a query string; ranges are set by the caller. */

const PEOPLE_SEARCHES = 'dataset="cribl_logs" channel=="SearchAuditLogger" message=="search finished"';

/** Bytes and last-seen time per source or destination, per worker group, from cribl_metrics. */
export const activity = (kind: 'input' | 'output'): string => {
  const metric = kind === 'input' ? 'total.in_bytes' : 'total.out_bytes';
  return `dataset="cribl_metrics" | where metric=="${metric}" and value > 0 and isnotnull(${kind}) | summarize bytes=sum(value), lastSeen=max(_time) by ${kind}, worker_group`;
};

/** Standard and dashboard searches run by people: rows with an app id (this app included) are excluded. */
export const searchesByPeople = (): string =>
  `${PEOPLE_SEARCHES} | extend app=tostring(stats.appId), t=tostring(stats.type) | where isempty(app) and (t=="standard" or t=="dashboard") | summarize n=count()`;

export const appsOpened = (): string =>
  'dataset="cribl_logs" channel=="plugins" message=="Serving app" | summarize n=count() by appId';

export const aiByAssistant = (): string =>
  'dataset="cribl_logs" cid=="service:ai" message=="Agent usage" | summarize requests=count(), conversations=dcount(sessionId), tokens=sum(toint(usage.total_tokens)) by channel';

export const aiConversations = (): string =>
  'dataset="cribl_logs" cid=="service:ai" message=="Agent usage" | summarize conversations=dcount(sessionId)';

export const detect = (): string =>
  'dataset="cribl_logs" channel=="app-backend" cid=="app:__cribl_security" | summarize n=count() by message';

/** Escapes regex metacharacters (and -) so the id matches literally, then doubles " for a KQL @"…" string. */
const escapeId = (id: string): string => id.replace(/[\\^$.|?*+()[\]{}-]/g, '\\$&').replace(/"/g, '""');

/** Matches a whole dataset name after "dataset", before the first pipe. */
const datasetPattern = (id: string): string =>
  `dataset[^|]*(^|[^A-Za-z0-9_-])${escapeId(id)}($|[^A-Za-z0-9_-])`;

/** One d<i> count per Lakehouse-engine dataset id, over searches run by people. Callers pass at least one id. */
export const lakehouseSearched = (ids: string[]): string =>
  `${PEOPLE_SEARCHES} | extend q=tostring(stats.query), app=tostring(stats.appId) | where isempty(app) | summarize `
  + ids.map((id, i) => `d${i}=countif(q matches regex @"${datasetPattern(id)}")`).join(', ');

/** The earliest event time in a dataset; zero events may give one row with a null earliest. */
export const coverage = (dataset: 'cribl_logs' | 'cribl_metrics'): string =>
  `dataset="${dataset}" | summarize earliest=min(_time)`;
