import { scheduleFor, keys } from "../../../src/lib/schedules";
for (const s of ["clopidogrel", "isosorbide mononitrate", "isosorbide dinitrate", "fluorouracil", "penicillamine", "danazol", "digoxin", "montelukast", "metoprolol succinate", "mycophenolate sodium", "progesterone", "loratadine", "phenytoin", "diclofenac potassium", "paracetamol"]) console.log(s.padEnd(24), JSON.stringify(scheduleFor([s], "tablet")));
console.log("keys", keys.size, [...keys.keys()].filter((k) => /isosorbide|fluorouracil|penicillamine|diclofenac/.test(k)));
