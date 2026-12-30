import {db,seed} from "../src/lib/database"
const modules=seed(db())
console.log("Imported",modules.length,"modules and",modules.flatMap(m=>m.lessons).length,"lessons. Admin is ready. Existing accounts and answers preserved.")
db().close()
