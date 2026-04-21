import type { FastifyInstance } from "fastify";
import z from 'zod'
import { db } from "../database.js";
import { checkSessionIdExists } from "../middlewares/check-session-id-exists.js";

export async function mealRoutes(app: FastifyInstance) {
  app.post('/', async (request, reply) => {
    const createMealResponse = z.object({
      name: z.string().min(1, 'name é obrigatório'),
      description: z.string().min(1, 'description é obrigatório'),
      mealTime: z.coerce.date(),
      isOnDiet: z.boolean()
     })
  
     const { name, description, isOnDiet, mealTime } = createMealResponse.parse(request.body)
  
     let sessionId = request.cookies.sessionId
  
     if (!sessionId) {
      sessionId = crypto.randomUUID()
  
      reply.cookie('sessionId', sessionId, {
        path: '/',
        maxAge: 60 * 60 * 24 * 7 // days
      })
     }
  
     await db('meals').insert({
      id: crypto.randomUUID(),
      session_Id: sessionId,
      name,
      description,
      is_on_diet: isOnDiet,
      date: mealTime
     })
  
     reply.status(201).send()
  })

  app.get('/', { preHandler: [checkSessionIdExists] }, async (request) => {
    const sessionId = request.cookies.sessionId

    const meals = await db('meals').where('session_id', sessionId).select()

    return { meals }
  })

  app.get('/:id', { preHandler: [checkSessionIdExists] }, async (request) => {
    const paramsSchema = z.object({
      id: z.uuid()
    })

    const { id } = paramsSchema.parse(request.params)

    const sessionId = request.cookies.sessionId

    const meal = await db('meals').where({
      id,
      session_id: sessionId
    }).first()

    return { meal }
  })

  app.get('/metrics', { preHandler: [checkSessionIdExists] }, async (request) => {
    const sessionId = request.cookies.sessionId

    const meals = await db('meals').where('session_id', sessionId).orderBy('created_at', 'asc')

    const totalMeals = meals.length
    const totalOnDiet = meals.filter(meal => meal.is_on_diet).length
    const totalOffDiet = meals.filter(meal => !meal.is_on_diet).length

    let bestStreak = 0
    let currentStreak = 0

    for (const meal of meals) {
      if (meal.is_diet) {
        currentStreak++
        bestStreak = Math.max(bestStreak, currentStreak)
      } else {
        currentStreak = 0
      }
    }

    return {
      metrics: {
        totalMeals,
        totalOnDiet,
        totalOffDiet,
        bestStreak
      }
    }

  })

  app.patch('/:id', { preHandler: [checkSessionIdExists] }, async (request, reply) => {
    const paramsSchema = z.object({
      id: z.uuid()
    })

    const updateMealResponse = z.object({
      name: z.string().min(1, 'name é obrigatório'),
      description: z.string().min(1, 'description é obrigatório'),
      mealTime: z.coerce.date(),
      isOnDiet: z.boolean()
    }).partial()

    const { id } = paramsSchema.parse(request.params)
    const body = updateMealResponse.parse(request.body)

    const sessionId = request.cookies.sessionId

    const updateMeal = await db('meals').where({
      id,
      session_id: sessionId
    }).update(body)

    if (updateMeal === 0) {
      return reply.status(404).send({
        error: 'Meal not found'
      })
    }

    return reply.status(204).send()
  }) 

  app.delete('/:id', { preHandler: [checkSessionIdExists] }, async (request) => {
    const paramsSchema = z.object({
      id: z.uuid()
    })

    const { id } = paramsSchema.parse(request.params)

    const sessionId = request.cookies.sessionId

    const meal = await db('meals').where({
      id,
      session_id: sessionId
    }).delete()

    if (meal === 0) {
      throw new Error('Meal not found')
}

    return { success: true }
  })

}