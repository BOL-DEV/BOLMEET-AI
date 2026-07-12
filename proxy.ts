import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Match public paths
const isPublicRoute = createRouteMatcher([
  "/",
  "/join/(.*)",
  "/meeting/(.*)",
  "/api/meetings(.*)",
  "/api/livekit/token(.*)",
]);

const middleware = clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect();
  }
});

export function proxy(request: any, event: any) {
  return middleware(request, event);
}

export default proxy;

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes and Server Actions
    '/(api|trpc)(.*)',
  ],
};
