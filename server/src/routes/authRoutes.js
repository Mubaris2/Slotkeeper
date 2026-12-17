const router = require('express').Router();
const controller = require('../controllers/authController');
const validators = require('../validators/authValidators');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');

router.post('/register', validators.register, validate, controller.register);
router.post('/login', validators.login, validate, controller.login);
router.get('/me', protect, controller.me);

module.exports = router;