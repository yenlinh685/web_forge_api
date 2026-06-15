import { Request, Response } from 'express'

import { responseData } from '../schemas/response'
import TagService from '../services/TagService'

class TagController {
    getAllTags = async (req: Request, res: Response) => {
        const tags = await TagService.getAllTags()

        res.json(responseData(tags))
    }
}

export default new TagController()
