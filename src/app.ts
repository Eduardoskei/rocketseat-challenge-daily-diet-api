import fastify from 'fastify'
import cookies from '@fastify/cookie'
import { mealRoutes } from './routes/meal.js'

export const app = fastify()

app.register(cookies)
app.register(mealRoutes, {
  prefix: '/meal'
})