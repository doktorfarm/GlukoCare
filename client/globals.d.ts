// Globals the page script may find. The hosted copy (hosted/build.mjs) loads the server into the page as glukoWorker.
declare var glukoWorker: { fetch(request: Request, env: unknown): Promise<Response> } | undefined;
