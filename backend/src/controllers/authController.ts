import { Router } from 'express';
import { loginSchema, parse } from '../middleware/validation';
import { AuthService } from '../services/authService';

/** Controllers only translate HTTP <-> service calls. No business rules, no SQL. */
export function authController(auth: AuthService): Router {
  const router = Router();

  router.post('/login', async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    res.json(await auth.login(email, password));
  });

  return router;
}
