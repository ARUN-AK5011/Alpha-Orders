import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";
import * as kv from "./kv_store.tsx";
const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Handle potentially prefixed routes (Supabase Edge Functions sometimes include /functions/v1)
const routes = new Hono();

// Health check endpoint
routes.get("/make-server-ed30e1cc/health", (c) => {
  return c.json({ status: "ok" });
});

// Auth Cleanup/Setup Endpoint (Only for initial setup)
routes.post("/make-server-ed30e1cc/signup", async (c) => {
  const { email, password } = await c.req.json();
  
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  // Check if user exists first to avoid errors? 
  // Admin createUser will return error if exists, which is fine.
  
  const { data, error } = await supabase.auth.admin.createUser({
    email: email,
    password: password,
    email_confirm: true,
    user_metadata: { role: 'admin' }
  });

  if (error) {
    return c.json({ error: error.message }, 400);
  }

  return c.json({ data });
});

// KV Store Endpoints
routes.get("/make-server-ed30e1cc/kv/:key", async (c) => {
  const key = c.req.param("key");
  try {
    const value = await kv.get(key);
    return c.json({ value });
  } catch (error) {
    return c.json({ error: error.message }, 500);
  }
});

routes.post("/make-server-ed30e1cc/kv", async (c) => {
  try {
    const { key, value } = await c.req.json();
    await kv.set(key, value);
    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: error.message }, 500);
  }
});

routes.delete("/make-server-ed30e1cc/kv/:key", async (c) => {
  const key = c.req.param("key");
  try {
    await kv.del(key);
    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: error.message }, 500);
  }
});

routes.get("/make-server-ed30e1cc/kv-prefix/:prefix", async (c) => {
  const prefix = c.req.param("prefix");
  try {
    const values = await kv.getByPrefix(prefix);
    return c.json({ values });
  } catch (error) {
    return c.json({ error: error.message }, 500);
  }
});

// Mount routes at root and at /functions/v1 to handle both deployment styles
app.route("/", routes);
app.route("/functions/v1", routes);

Deno.serve(app.fetch);