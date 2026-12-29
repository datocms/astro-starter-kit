import type { APIRoute } from 'astro';
import { RequestRefusedError, TooManyRequestsError, createChannel } from 'datocms-listen';
import { buildRequestOptions } from '~/lib/datocms/executeQuery';
import { isDraftModeEnabled } from '~/lib/draftMode';
import { handleUnexpectedError, invalidRequestResponse } from './utils';

export const prerender = false;

/**
 * This route handler creates a channel of the DatoCMS Real-time Updates API for
 * the browser. The API token stays on the server: the browser receives only the
 * URL of the channel, and opens it with no token.
 *
 * https://www.datocms.com/docs/real-time-updates-api/api-reference
 *
 * This route is public. It returns published content, or drafts if the visitor
 * is in Draft Mode. The browser sends only the query and its variables, and
 * `buildRequestOptions()` sets all the other options, as for the page.
 */
export const POST: APIRoute = async ({ request, cookies }) => {
  const body = await request.json().catch(() => null);

  if (typeof body?.query !== 'string') {
    return invalidRequestResponse('Missing query', 400);
  }

  try {
    const { url } = await createChannel(body.query, {
      variables: body.variables,
      ...buildRequestOptions(isDraftModeEnabled(cookies)),
    });

    // The URL expires after some seconds, so no cache must keep this response
    return Response.json({ url }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    // The browser tries again after a 429, and stops after any other 4xx status
    if (error instanceof TooManyRequestsError || error instanceof RequestRefusedError) {
      const retryAfter = error.response.headers.get('Retry-After');

      return new Response(null, {
        status: error.response.status,
        headers: retryAfter ? { 'Retry-After': retryAfter } : {},
      });
    }

    return handleUnexpectedError(error);
  }
};
