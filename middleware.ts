import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Match public paths
const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/join/(.*)",
  "/meeting/(.*)",
  "/api/meetings(.*)",
  "/api/livekit/token(.*)",
  "/api/deepgram/token(.*)",
  "/api/meeting/history(.*)",
  "/api/meeting/transcript(.*)",
  "/api/meeting/screenshot(.*)",
]);

const middleware = clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect();
  }
});

export default middleware;

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    '/((?!_next|[^?]*\\.[\\w]+$).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
