import { executeQuery as libExecuteQuery } from '@datocms/cda-client';
import { DATOCMS_BASE_EDITING_URL, DATOCMS_READONLY_API_TOKEN } from 'astro:env/server';
import type { TadaDocumentNode } from 'gql.tada';

/**
 * Returns the options of a request to DatoCMS: drafts if `includeDrafts` is
 * true, published content otherwise.
 *
 * Both `executeQuery()` and the `/api/realtime-subscriptions` route use it, so a
 * page and its real-time updates always read the same content.
 *
 * The result contains the API token: use it only on the server.
 */
export function buildRequestOptions(includeDrafts: boolean) {
  return {
    token: DATOCMS_READONLY_API_TOKEN,
    includeDrafts,
    excludeInvalid: true,
    /*
     * Enable content-link for draft content only. This embeds stega-encoded
     * metadata in text fields, which the @datocms/content-link package uses
     * to create click-to-edit overlays. When editors click on content, they're
     * taken directly to the corresponding field in the DatoCMS editor.
     *
     * This works both:
     * - On the standalone website (opens DatoCMS in a new tab)
     * - Inside the Web Previews plugin Visual mode (opens field in side panel)
     *
     * Only enabled for draft content to avoid the overhead in production.
     */
    contentLink: includeDrafts ? ('v1' as const) : undefined,
    baseEditingUrl: includeDrafts ? DATOCMS_BASE_EDITING_URL : undefined,
  };
}

/**
 * Executes a GraphQL query using the DatoCMS Content Delivery API.
 *
 * The API token reads both published and draft content. Only the
 * `includeDrafts` option selects which of the two the query returns.
 *
 * Call this function only on the server: the token must not reach the browser.
 */
export async function executeQuery<Result, Variables>(
  query: TadaDocumentNode<Result, Variables>,
  options?: ExecuteQueryOptions<Variables>,
) {
  const result = await libExecuteQuery(query, {
    variables: options?.variables,
    ...buildRequestOptions(options?.includeDrafts ?? false),
  });

  return result;
}

type ExecuteQueryOptions<Variables> = {
  variables?: Variables;
  includeDrafts?: boolean;
};
