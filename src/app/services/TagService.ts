import { CourseTag } from '../models'
import handleServiceError from '~/utils/handleServiceError'

class TagService {
    getAllTags = async () => {
        try {
            const tags = await CourseTag.findAll()

            return tags
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new TagService()
