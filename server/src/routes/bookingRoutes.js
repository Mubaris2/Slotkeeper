const router = require('express').Router();
const controller = require('../controllers/bookingController');
const validators = require('../validators/bookingValidators');
const validate = require('../middleware/validate');
const { protect, restrictTo } = require('../middleware/auth');

router.use(protect);

router.post('/', validators.create, validate, controller.create);
router.get('/mine', controller.mine);
router.get('/', restrictTo('admin'), validators.list, validate, controller.list);
router.patch('/:id/cancel', controller.cancel);

module.exports = router;