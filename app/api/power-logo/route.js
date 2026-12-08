export function GET(request) {
  return Response.redirect(new URL('/power-logo.png', request.url), 308);
}