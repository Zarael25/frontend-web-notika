import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { template, readStudentFile, matchesCourse } from '../src/modules/students/student-excel.ts';

const course={grade:3,group:'A'};
async function blank() {
  const book=new ExcelJS.Workbook();
  await book.xlsx.load(await template(course));
  return book;
}
async function read(book) {
  return readStudentFile(new File([await book.xlsx.writeBuffer()],'Lista.XLSX'));
}

test('student template keeps the two header rows, frozen view and text identifiers',async()=>{
  const book=await blank(),sheet=book.worksheets[0];
  assert.equal(sheet.getCell('A1').value,'Curso: 3ro A');
  assert.deepEqual(sheet.getRow(2).values.slice(1),['Nº','Nombre','Carnet','Correo','Celular','Apellido Unico','Estado de cuenta']);
  assert.equal(sheet.views[0].ySplit,2);
  for (const key of ['C','E']) assert.equal(sheet.getColumn(key).numFmt,'@');
  for (const key of ['F3','G1000']) assert.equal(sheet.getCell(key).dataValidation.type,'list');
  const [empty]=await read(book);
  assert.equal(empty.rows.length,0);
  assert.match(empty.problems[0],/no contiene/);
});

test('student spreadsheets isolate visible sheets, keep original rows and handle numeric and text identities',async()=>{
  const book=await blank(),sheet=book.worksheets[0];
  sheet.getRow(3).values=[33,' Vega Ana ','00123-X',null,'07000001',' True ','fAlSe'];
  sheet.getRow(5).values=[1,'Paz Ríos Luis',23456,'luis@example.com',70000001];
  sheet.getRow(6).values=[null,'Luna Alba','003',null,null,false,true];
  sheet.getRow(999).height=20;
  const other=book.addWorksheet('Segundo curso');
  other.getCell('A1').value='Curso: 4to B Diseño Gráfico';
  other.getRow(2).values=sheet.getRow(2).values;
  other.getRow(3).values=[null,'Estudiante de prueba','004',null,null,true,false];
  book.addWorksheet('Auxiliar',{state:'hidden'});
  const data=await read(book);
  assert.equal(data.length,2);
  assert.deepEqual(data[0].problems,[]);
  assert.equal(data[0].numericIdentities,1);
  assert.deepEqual(data[0].rows.map(x=>[x.row,x.identityNumber,x.hasSingleSurname,x.active]),
    [[3,'00123-X',true,false],[5,'23456',false,true],[6,'003',false,true]]);
  assert.equal(data[0].rows[0].mobilePhone,'07000001');
  assert.equal(data[0].rows[1].mobilePhone,'70000001');
  assert.equal(data[1].rows[0].active,false);
  assert.equal(data[1].rows[0].hasSingleSurname,true);
  assert.equal(matchesCourse(data[1].title,course),false);
  assert.equal(matchesCourse(data[1].title,{grade:4,group:'B'}),true);
  assert.equal(matchesCourse('Curso: 3.º A',course),true);
  assert.equal(matchesCourse('Curso: 3ro AB',course),false);
});

test('invalid cells are reported by row without evaluating formulas or leaking field values',async()=>{
  const book=await blank(),s=book.worksheets[0];
  const values=[['',123],['Ana',''],['Ana',2.5],['Ana','01','bad'],['Ana','02',null,'123'],
    ['Ana','03',null,null,'maybe'],['Ana','04',null,null,null,0],
    ['Ana',{formula:'1+1',result:2}],['Ana','05',null,null,'TRUE','FALSE']];
  values.forEach((data,i)=>{s.getRow(i+3).values=[i+1,...data];});
  const [result]=await read(book);
  assert.equal(result.rows.length,1);
  assert.equal(result.rows[0].row,11);
  assert.equal(result.problems.length,8);
  assert.ok(result.problems.every((issue,i)=>issue.startsWith('Fila '+(i+3)+' · ')));
  assert.doesNotMatch(result.problems.join(' '),/Ana|maybe|bad/);
  s.getCell('C2').value='Otro';
  assert.match((await read(book))[0].problems[0],/C2/);
});

test('rejects corrupt, incompatible and oversized workbooks',async()=>{
  await assert.rejects(readStudentFile(new File([], 'file.xls')),/xlsx/);
  await assert.rejects(readStudentFile(new File(['bad'], 'file.xlsx')),/leer/);
  await assert.rejects(readStudentFile({name:'file.xlsx',size:6*1024*1024}),/5 MB/);
});
