# Code0 VS Code Extension – Development Usage Log

This document records the genuine development activities performed using the **Code0** VS Code extension ([`frigga.code0`](https://marketplace.visualstudio.com/items?itemName=frigga.code0)) during the development of **FixFlow**. Each entry documents the task, Code0's actual contribution, independent verification performed against the codebase and runtime behavior, and the final outcome.

---

## Activity 1 – MongoDB Schema Design Review

1. **Task Performed:**
   Reviewed the MongoDB Atlas connection setup ([`server/config/db.js`](../server/config/db.js)) and planned Mongoose schemas for `User` ([`server/models/User.js`](../server/models/User.js)) and `Issue` ([`server/models/Issue.js`](../server/models/Issue.js)).

2. **How Code0 Helped:**
   Code0 reviewed the planned schema structure and recommended:
   - Core fields, data types, and enum validation (`role` values for users; `category`, `priority`, and `status` values for issues).
   - Compound indexes aligned with dashboard query patterns (`reportedBy`, `assignedTo`, and `status`/`priority` filters).
   - Security safeguards such as hiding password hashes from default queries (`select: false`) and hashing passwords before saving.

3. **What Was Independently Verified:**
   - Compared Code0's recommendations directly against FixFlow's assessment requirements (ensuring no unnecessary fields or over-engineered complexity were introduced).
   - Implemented `User.js` and `Issue.js` using Mongoose 9 async `pre("save")` hook syntax (`bcryptjs` hashing) and `toJSON` transforms that strip `password` and `__v`.
   - Verified index creation, schema validation rejections (`ValidationError`), `matchPassword()`, `.populate("reportedBy assignedTo")`, and timestamps directly against the live MongoDB Atlas `fixflow` cluster.

4. **Final Outcome:**
   No files were modified directly by Code0. The reviewed schema design and indexes were implemented cleanly in [`server/models/User.js`](../server/models/User.js) and [`server/models/Issue.js`](../server/models/Issue.js) and verified against Atlas.

---

## Activity 2 – Authentication and Authorization Security Review

1. **Task Performed:**
   Conducted a security review of [`server/models/User.js`](../server/models/User.js), [`server/controllers/authController.js`](../server/controllers/authController.js), and [`server/middleware/authMiddleware.js`](../server/middleware/authMiddleware.js).

2. **How Code0 Helped:**
   Code0 audited `bcryptjs` password hashing, JWT generation and verification, role restrictions, and public registration rules. It flagged a potential missing explicit admin authorization check inside the `createTechnician` and `getTechnicians` controller functions in `authController.js`.

3. **What Was Independently Verified:**
   - Inspected [`server/routes/authRoutes.js`](../server/routes/authRoutes.js) and [`server/controllers/authController.js`](../server/controllers/authController.js) directly: confirmed both `/api/auth/technicians` routes (`GET` and `POST`) already enforced `protect` and `authorize("admin")` at the router level.
   - Added explicit defense-in-depth `req.user.role !== "admin"` checks inside `createTechnician` and `getTechnicians` in `authController.js`, so authorization holds even if the controller functions are inspected or mounted independently.
   - Added additional security hardening identified during the review:
     - Startup validation of `JWT_SECRET` (minimum 32 characters) in [`server/server.js`](../server/server.js) and `generateToken()`.
     - Explicit `HS256` algorithm pinning in `jwt.sign` and `jwt.verify`.
     - Shared `validateAccountInput()` enforcing string-only inputs, rejecting whitespace-only passwords, and capping passwords at 72 characters for `bcryptjs`.
   - Ran live HTTP + MongoDB Atlas tests confirming `User` and `Technician` roles receive `403 Forbidden` on `GET` and `POST /api/auth/technicians`, while `Admin` receives `200`/`201`.

4. **Final Outcome:**
   Confirmed route-level admin protection was active, strengthened controller-level defense-in-depth, hardened JWT and password validation, and verified all role boundaries with passing automated HTTP tests.

---

## Activity 3 – Issue Management REST API Design

1. **Task Performed:**
   Reviewed the design for [`server/controllers/issueController.js`](../server/controllers/issueController.js) and [`server/routes/issueRoutes.js`](../server/routes/issueRoutes.js) covering issue CRUD, technician assignment, status workflow updates, and dashboard statistics.

2. **How Code0 Helped:**
   Code0 proposed the eight REST endpoints (`GET /api/issues`, `POST /api/issues`, `GET /api/issues/:id`, `PUT /api/issues/:id`, `PUT /api/issues/:id/assign`, `PUT /api/issues/:id/status`, `DELETE /api/issues/:id`, and `GET /api/dashboard/stats`) along with role-based authorization rules, ownership checks, technician assignment validation, input validation, pagination suggestions, and structured error handling.

3. **What Was Independently Verified:**
   - Reviewed Code0's recommendations against FixFlow's moderate-complexity scope and permission rules:
     - Implemented backend scoping (`user`: own issues, `technician`: assigned issues, `admin`: all issues), ObjectId validation (`400`), missing resource checks (`404`), and status transition validation (`Pending → Assigned → In Progress → Resolved` and `Assigned → Resolved`).
     - Enforced strict restrictions: only Admins can assign technicians, change priority after creation, delete issues, or view `GET /api/dashboard/stats`; Users cannot delete issues or modify resolved issues; Technicians can update status/resolution notes only on issues assigned to them.
     - Intentionally deferred pagination to keep the API and UI straightforward for a college/small-organization deployment (documented under Known Limitations in `README.md`).
   - Executed end-to-end API tests across all three roles (`User`, `Technician`, `Admin`) against MongoDB Atlas, verifying all `200`/`201`/`400`/`401`/`403`/`404` responses.

4. **Final Outcome:**
   All eight REST endpoints were implemented in [`server/controllers/issueController.js`](../server/controllers/issueController.js) and [`server/routes/issueRoutes.js`](../server/routes/issueRoutes.js), mounted in [`server/server.js`](../server/server.js), and verified with automated multi-role API tests and live frontend integration tests.

---

> **Transparency Note:** An additional Code0 review was attempted on the frontend codebase, but the extension entered a repeated generation loop and was stopped manually. Consistent with assessment integrity guidelines, that incomplete attempt is not counted as a completed activity.
