import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

/*== STEP 1 ===============================================================
The section below creates a Todo database table with a "content" field. Try
adding a new "isDone" field as a boolean. The authorization rule below
specifies that any unauthenticated user can "create", "read", "update", 
and "delete" any "Todo" records.
=========================================================================*/
const schema = a.schema({
  Portfolio: a
.model({
      name: a.string().required(),
      description: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  Ticker: a
    .model({
      symbol: a.string().required(),
      companyName: a.string(),
      baseYield: a.float(),
      expectedFiveYearGrowth: a.float(),
    })
    .authorization((allow) => [allow.owner()]),

  TickerLot: a
    .model({
      ticker: a.string().required(),
      shares: a.float().required(),
      costPerShare: a.float().required(),
      purchaseDate: a.date().required(),
      portfolios: a.string().array().required(),
      calculateAccumulatedProfitLoss: a.boolean(),
      isDividend: a.boolean(),
      isShort: a.boolean(),
      baseYield: a.float(),
      notes: a.string(),
      totalCost: a.float(),
    })
    .authorization((allow) => [allow.owner()]),

  FmpApiKey: a
    .model({
      apiKey: a.string().required(),
      isActive: a.boolean().default(true),
      createdAt: a.datetime(),
      updatedAt: a.datetime(),
    })
    .authorization((allow) => [allow.owner()]),

  CashPosition: a
    .model({
      type: a.string().required(),         // 'TREASURY' | 'MONEY_MARKET'
      label: a.string().required(),
      principal: a.float().required(),
      annualYieldPct: a.float().required(),
      endDate: a.date(),
      portfolios: a.string().array(),
    })
    .authorization((allow) => [allow.owner()]),

  PortfolioSnapshot: a
    .model({
      name: a.string().required(),
      description: a.string(),
      capturedAt: a.datetime().required(),
      lotsJson: a.string().required(),
      cashPositionsJson: a.string().required(),
      portfoliosJson: a.string().required(),
    })
    .authorization((allow) => [allow.owner()]),
});


export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});

/*== STEP 2 ===============================================================
Go to your frontend source code. From your client-side code, generate a
Data client to make CRUDL requests to your table. (THIS SNIPPET WILL ONLY
WORK IN THE FRONTEND CODE FILE.)

Using JavaScript or Next.js React Server Components, Middleware, Server 
Actions or Pages Router? Review how to generate Data clients for those use
cases: https://docs.amplify.aws/gen2/build-a-backend/data/connect-to-API/
=========================================================================*/

/*
"use client"
import { generateClient } from "aws-amplify/data";
import type { Schema } from "@/amplify/data/resource";

const client = generateClient<Schema>() // use this Data client for CRUDL requests
*/

/*== STEP 3 ===============================================================
Fetch records from the database and use them in your frontend component.
(THIS SNIPPET WILL ONLY WORK IN THE FRONTEND CODE FILE.)
=========================================================================*/

/* For example, in a React component, you can use this snippet in your
  function's RETURN statement */
// const { data: todos } = await client.models.Todo.list()

// return <ul>{todos.map(todo => <li key={todo.id}>{todo.content}</li>)}</ul>
