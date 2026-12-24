import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    APP_ACCESS_CODE: v.string(),
  },
});

export default app;
