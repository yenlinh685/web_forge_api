import express from 'express'

import TagController from '~/app/controllers/TagController'

const router = express.Router()

router.get('/', TagController.getAllTags)

export default router
