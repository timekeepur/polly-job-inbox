import { webSearch } from "eve/tools/web_search"

/**
 * Web search, for follow-up questions such as "who leads design at Northwind?". eve turns its
 * default tools off in agent.ts, and this file adds search back. Delete it to remove search.
 */
export default webSearch({ provider: "parallel" })
