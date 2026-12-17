const request = require("supertest");
const app = require("../server");

describe("Task Manager API", () => {
  test("GET /health should return OK", async () => {
    const res = await request(app).get("/health");
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe("OK");
  });

  test("GET /api/tasks should return all tasks", async () => {
    const res = await request(app).get("/api/tasks");
    expect(res.statusCode).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
  });

  test("POST should create a task", async () => {
    const res = await request(app).post("/api/tasks").send({ title: "Test DevOps" });
    expect(res.statusCode).toBe(201);
    expect(res.body.title).toBe("Test DevOps");
    expect(res.body.completed).toBe(false);
  });

  test("PUT should update a task", async () => {
    const created = await request(app).post("/api/tasks").send({ title: "Task to update" });
    const res = await request(app).put(`/api/tasks/${created.body.id}`).send({ completed: true });
    expect(res.statusCode).toBe(200);
    expect(res.body.completed).toBe(true);
  });

  test("DELETE should remove a task", async () => {
    const created = await request(app).post("/api/tasks").send({ title: "Task to delete" });
    const id = created.body.id;
    const res = await request(app).delete(`/api/tasks/${id}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe("Task deleted successfully");
    const check = await request(app).get(`/api/tasks/${id}`);
    expect(check.statusCode).toBe(404);
  });

  test("POST should reject an empty title", async () => {
    const res = await request(app).post("/api/tasks").send({ title: "" });
    expect(res.statusCode).toBe(400);
  });
});