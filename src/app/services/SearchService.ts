import { Course } from '../models'
import { sequelize } from '~/config/database'
import handleServiceError from '~/utils/handleServiceError'

class SearchService {
    search = async ({ q }: { q: string }) => {
        try {
            const [courses] = await Promise.all([
                Course.findAll({
                    where: sequelize.literal(`MATCH(title) AGAINST(${sequelize.escape(q + '*')} IN BOOLEAN MODE)`),
                    limit: 5,
                    logging: console.log,
                }),
            ])

            return {
                courses,
            }
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new SearchService()
