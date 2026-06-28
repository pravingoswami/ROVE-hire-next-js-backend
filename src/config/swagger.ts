import swaggerJsdoc from "swagger-jsdoc";

import { env } from "./env";

const swaggerDefinition = {
  openapi: "3.0.0",
  info: {
    title: "ROVE Hire API",
    version: "1.0.0",
    description:
      "Internal recruitment platform API — HR portal, candidate applications, interviews, and offer documents.",
  },
  servers: [{ url: `http://localhost:${env.port}`, description: "Local" }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      SuccessResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          data: { type: "object" },
        },
      },
      ErrorResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          error: {
            type: "object",
            properties: {
              message: { type: "string" },
              code: { type: "string" },
            },
          },
        },
      },
    },
  },
  tags: [
    { name: "Auth" },
    { name: "Dashboard" },
    { name: "Jobs" },
    { name: "Candidates" },
    { name: "Interviews" },
    { name: "Integrations" },
    { name: "Applications" },
    { name: "Documents" },
  ],
  paths: {
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "HR login",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string", minLength: 8 },
                },
              },
            },
          },
        },
        responses: { 200: { description: "Login successful" } },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        summary: "Get current HR user",
        responses: { 200: { description: "Current user" } },
      },
    },
    "/dashboard": {
      get: {
        tags: ["Dashboard"],
        security: [{ bearerAuth: [] }],
        summary: "Dashboard stats and pipeline counts",
        responses: { 200: { description: "Dashboard data" } },
      },
    },
    "/jobs/public": {
      get: {
        tags: ["Jobs"],
        summary: "Public job board (open jobs only)",
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
          { name: "search", in: "query", schema: { type: "string" } },
        ],
        responses: { 200: { description: "Paginated open jobs" } },
      },
    },
    "/jobs": {
      get: {
        tags: ["Jobs"],
        security: [{ bearerAuth: [] }],
        summary: "List all jobs (HR)",
        responses: { 200: { description: "Paginated jobs" } },
      },
      post: {
        tags: ["Jobs"],
        security: [{ bearerAuth: [] }],
        summary: "Create job",
        responses: { 201: { description: "Job created" } },
      },
    },
    "/jobs/{id}": {
      get: {
        tags: ["Jobs"],
        security: [{ bearerAuth: [] }],
        summary: "Get job by ID",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Job detail" } },
      },
      patch: {
        tags: ["Jobs"],
        security: [{ bearerAuth: [] }],
        summary: "Update job",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Job updated" } },
      },
      delete: {
        tags: ["Jobs"],
        security: [{ bearerAuth: [] }],
        summary: "Delete job (only if no candidates)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Job deleted" } },
      },
    },
    "/candidates": {
      get: {
        tags: ["Candidates"],
        security: [{ bearerAuth: [] }],
        summary: "List candidates with filters",
        responses: { 200: { description: "Paginated candidates" } },
      },
      post: {
        tags: ["Candidates"],
        security: [{ bearerAuth: [] }],
        summary: "Add candidate with resume PDF",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["name", "email", "jobId", "resume"],
                properties: {
                  name: { type: "string" },
                  email: { type: "string", format: "email" },
                  jobId: { type: "string" },
                  resume: { type: "string", format: "binary" },
                },
              },
            },
          },
        },
        responses: { 201: { description: "Candidate created" } },
      },
    },
    "/apply/{token}": {
      get: {
        tags: ["Applications"],
        summary: "Get public application form data",
        parameters: [{ name: "token", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Application form context" } },
      },
      post: {
        tags: ["Applications"],
        summary: "Submit public application form",
        parameters: [{ name: "token", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Application submitted" } },
      },
    },
    "/interviews": {
      get: {
        tags: ["Interviews"],
        security: [{ bearerAuth: [] }],
        summary: "List interviews",
        responses: { 200: { description: "Paginated interviews (includes meetLink)" } },
      },
    },
    "/interviews/{id}": {
      get: {
        tags: ["Interviews"],
        security: [{ bearerAuth: [] }],
        summary: "Get interview details",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Interview with Google Meet link" } },
      },
    },
    "/integrations/google-meet": {
      get: {
        tags: ["Integrations"],
        security: [{ bearerAuth: [] }],
        summary: "Google Meet integration status and setup steps",
        responses: { 200: { description: "Configuration status and account setup steps" } },
      },
    },
    "/documents/{id}/download": {
      get: {
        tags: ["Documents"],
        security: [{ bearerAuth: [] }],
        summary: "Download document",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Download URL or file stream" } },
      },
    },
  },
};

export const swaggerSpec = swaggerJsdoc({
  definition: swaggerDefinition,
  apis: [],
});
