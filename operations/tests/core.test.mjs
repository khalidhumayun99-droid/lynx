import test from "node:test";
import assert from "node:assert/strict";
import {parse,norm,indexAccounts,dateOK,dayIST} from "../src/core.ts";
test("CHUCK workbook naming, parsing and lead metadata",()=>{
 const w=parse("Pro-Con_2026_November_1_Electrical Grid Equipments.csv");
 assert.equal(w?.key,"procon");assert.equal(w?.campaign,"Electrical Grid Equipments");
 assert.equal(parse("Phillips_Precision_2026_November_1_Semi Conductor.csv")?.key,"phillipsprecision");
 assert.equal(parse("invalid.csv"),null);
});
test("Swiss consolidates and aliases never silently override accounts",()=>{
 const base={account_id:"swiss",client_name:"Swiss Technologies",aliases_json:'["Swiss"]',sir_name:"Ajay",atl_name:"BEDAVYAS",sir_email:null,atl_email:null,next_delivery_due_date:null,delivery_schedule_note:null,record_version:1,is_active:1};
 assert.equal(indexAccounts([base]).get("swiss")?.account_id,"swiss");
 assert.equal(indexAccounts([base]).get("swisstechnologies")?.account_id,"swiss");
 assert.equal(indexAccounts([base,{...base,account_id:"other",client_name:"Other",aliases_json:'["Swiss"]'}]).get("swiss"),null);
});
test("Business timezone and date validation",()=>{
 assert.equal(norm("E&M"),"em");
 assert.equal(dateOK("2026-11-09"),true);assert.equal(dateOK("2026-02-29"),false);
 assert.equal(dayIST("2026-11-02T21:00:00Z"),"2026-11-03");
});
