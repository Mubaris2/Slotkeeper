const router = require('express').Router();
const controller = require('../controllers/authController');
const validators = require('../validators/authValidators');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { rateLimit } = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many attempts, try again later' },
});

router.post('/login', loginLimiter, validators.login, validate, controller.login);
router.post('/register', loginLimiter, validators.register, validate, controller.register);
router.get('/me', protect, controller.me);

module.exports = router;