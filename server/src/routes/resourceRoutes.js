const router = require('express').Router();
const controller = require('../controllers/resourceController');
const { resource } = require('../validators/resourceValidators');
const validate = require('../middleware/validate');
const { protect, restrictTo } = require('../middleware/auth');

router.use(protect);

router.get('/', controller.list);
router.get('/:id', controller.getOne);
router.post('/', restrictTo('admin'), resource, validate, controller.create);
router.put('/:id', restrictTo('admin'), resource, validate, controller.update);
router.delete('/:id', restrictTo('admin'), controller.remove);

module.exports = router;