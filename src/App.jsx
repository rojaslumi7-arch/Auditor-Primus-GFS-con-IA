// IAuditor v3.0 — Plataforma de Auditoría Primus GFS 4.0
// Un producto de Soluciones IA-ICL
// Base de datos REAL: 118 preguntas (MOD-1 + MOD-4) embebidas
// Para módulos adicionales: cargar primus-db-production.js en window.PRIMUS_DB

import { useState, useRef, useEffect } from "react";
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, googleProvider, functions } from './firebase.js';
import {
  getOrCreateCompany, getCompanyProfile, updateCompanyProfile,
  getUserOperations, saveOperation,
  createAudit, getInProgressAudit, updateAuditProgress, completeAudit,
  getAllCompanies, activateCompany,
} from './db.js';

const ADMIN_EMAILS = ["rojaslumi7@gmail.com"];

// Llamadas a las Cloud Functions (functions/index.js) — la API key de Anthropic
// vive solo en el servidor, nunca aquí en el frontend.
const extractEvidenceFn = httpsCallable(functions, 'extractEvidence');
const evaluateAnswerFn = httpsCallable(functions, 'evaluateAnswer');

// ─── EMBEDDED QUESTION DATABASE (MOD-1 + MOD-4) ──────────────────────────
const EMBEDDED_DB = {"MOD-1":{"nEs":"Sistema de Gestión de Inocuidad Alimentaria (FSMS)","nEn":"Food Safety Management System (FSMS)","opt":false,"noSc":false,"qs":[{"id":"1.01.01","sec":"1.01","sEs":"Sistema de gestión","sEn":"Management System","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe una política documentada de inocuidad alimentaria que detalle el compromiso de la empresa con la inocuidad?","e":"La política debe incluir una declaración clara y objetivos detallados del compromiso de la empresa con la inocuidad, promoviendo una cultura proactiva y comprometida, legislación alimentaria, mejores prácticas y mejora continua, incluyendo cómo se miden y verifican los objetivos. Todos en la empresa deben entender la política y ser conscientes de su rol en asegurar que se cumpla. La política debe estar publicada en áreas visibles para visitantes y trabajadores y en los idiomas que comprendan los trabajadores."},"en":{"q":"Is there a documented food safety policy detailing the company's commitment to food safety?","e":"The policy should include a clear statement and detailed objectives of the company's commitment to food safety, promoting a proactive and committed food safety culture, food laws, best practices and continued improvement including how objectives are measured and verified. Everyone in the company should understand the food safety policy and be aware of their role. The policy should be posted in area(s) visible to visitors and workers and in the language(s) understood by the workers."}},{"id":"1.01.02","sec":"1.01","sEs":"Sistema de gestión","sEn":"Management System","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un plan documentado de evaluación de cultura de inocuidad alimentaria que incluya al menos: comunicación, capacitación, retroalimentación de empleados y medición de desempeño en actividades relacionadas con inocuidad?","e":"El plan de evaluación de cultura de inocuidad debe ser una iniciativa estructurada y en evolución que evalúe y mejore activamente la cultura de inocuidad de la operación. El plan debe estar diseñado para identificar áreas de mejora y promover comportamientos positivos alrededor de la inocuidad alimentaria."},"en":{"q":"Is there an established, implemented, and maintained food safety culture assessment plan that includes at least: communication, training, employee feedback, and performance measurement on food safety-related activities?","e":"The food safety culture assessment plan should be a structured and evolving initiative that actively evaluates and enhances the operation's food safety culture. The plan should be designed to identify areas for improvement and promote positive behaviors around food safety."}},{"id":"1.01.03","sec":"1.01","sEs":"Sistema de gestión","sEn":"Management System","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe un organigrama que muestre a todos los gerentes y trabajadores involucrados en actividades de inocuidad y documentación (descripciones de puesto) que detalle sus responsabilidades de inocuidad?","e":"El organigrama debe mostrar posiciones y estructura de reporte de los trabajadores cuyas actividades afectan la inocuidad alimentaria. Debe detallar funciones y responsabilidades de inocuidad. Se deben indicar suplentes adecuados. El documento debe estar firmado y fechado por la gerencia para indicar que es actual y preciso."},"en":{"q":"Is there an organizational chart showing all management and workers who are involved in safety related activities and documentation (job descriptions) detailing their food safety responsibilities?","e":"The organizational chart should show positions and reporting structure of workers whose activities affect food safety. This document should detail job functions and responsibilities related to food safety. Suitable alternates should be indicated. Document should be signed and dated by management to indicate it is current and accurate."}},{"id":"1.01.04","sec":"1.01","sEs":"Sistema de gestión","sEn":"Management System","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un comité de inocuidad alimentaria y hay registros de reuniones de inocuidad con los temas tratados y los asistentes?","e":"Las reuniones dedicadas a temas de inocuidad, o que los incluyan, deben registrarse como prueba del compromiso continuo de la empresa (frecuencia mínima cada 3 meses). Estas reuniones deben detallar el involucramiento de la Alta Gerencia en el programa de inocuidad."},"en":{"q":"Is there a food safety committee and are there logs of food safety meetings with topics covered and attendees?","e":"Meetings devoted to or including food safety topics should be recorded as proof of company's ongoing commitment to food safety (minimum frequency every 3 months). These meetings should detail Senior Management involvement in the Food Safety program."}},{"id":"1.01.05","sec":"1.01","sEs":"Sistema de gestión","sEn":"Management System","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un sistema de gestión de capacitación que muestre qué tipos de capacitación se requieren para varios puestos, quién ha sido capacitado, cuándo, qué capacitaciones faltan y un calendario de capacitación?","e":"La empresa debe tener un sistema (ej. matriz de capacitación) que muestre los tipos de capacitación requeridos para los diversos roles que afectan la inocuidad, quién ha sido capacitado, cuándo, qué capacitaciones faltan y un calendario. Los registros de capacitación requeridos bajo preguntas específicas serán revisados en los módulos aplicables."},"en":{"q":"Is there a training management system in place that shows what types of training are required for various job roles, who has been trained, when, which trainings still need to be taken, and a training schedule?","e":"The company has a system (e.g., training matrix) that shows what types of trainings are required for various job roles that affect food safety, who has been trained, when, which trainings still need to be taken, and a training schedule."}},{"id":"1.01.06","sec":"1.01","sEs":"Sistema de gestión","sEn":"Management System","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe un programa documentado de control de alérgenos?","e":"Independientemente de si se manejan alérgenos, debe existir un programa documentado con evaluación de riesgo de contacto cruzado y controles implementados para reducir o eliminar riesgos. El programa debe incluir una lista actualizada de alérgenos manejados en el sitio (y en países de destino si aplica). Los trabajadores deben estar capacitados en concientización de alérgenos."},"en":{"q":"Is there a documented allergen control program?","e":"Regardless of whether allergens are grown, stored or handled, there should be a documented allergen control program with a risk assessment of allergen cross contact and implemented controls to reduce or eliminate risks. The program should include an up-to-date list of any allergens on site. Workers are trained on allergen awareness."}},{"id":"1.01.07","sec":"1.01","sEs":"Sistema de gestión","sEn":"Management System","pts":15,"af":false,"inf":false,"es":{"q":"¿Existe una revisión documentada por la gerencia de todo el sistema de gestión de inocuidad al menos cada 12 meses, incluyendo evaluación de recursos y registros de cambios realizados?","e":"Debe haber verificación escrita de todo el sistema de gestión de inocuidad incluyendo el sistema HACCP y Controles Preventivos FDA FSMA (si aplica) a intervalos planificados (mínimo cada 12 meses) con evidencia de involucramiento de la alta gerencia (firmas, minutas). La revisión debe determinar la necesidad de cambios y los cambios realizados deben documentarse."},"en":{"q":"Is there documented management verification review of the entire food safety management system at least every 12 months, including an evaluation of resources, and are there records of changes made?","e":"There should be written verification of the entire food safety management system including HACCP and FDA FSMA Preventive Controls (if applicable) at planned intervals (minimum every 12 months) with evidence that senior management is involved in the review. The review should determine the need for changes and changes made should be documented."}},{"id":"1.01.08","sec":"1.01","sEs":"Sistema de gestión","sEn":"Management System","pts":3,"af":false,"inf":false,"es":{"q":"¿Donde existen guías específicas de la industria o mejores prácticas para el cultivo y/o producto, la operación tiene una copia actual del documento?","e":"Debe haber una copia actual de cualquier guía específica de la industria para el cultivo y/o producto, documentos de mejores prácticas y regulaciones gubernamentales requeridas. Toda la legislación o guías nacionales y locales deben estar consideradas (ej. US Produce Safety Rule, FSMA, CA LGMA, Canada SFCR)."},"en":{"q":"Where specific industry guidelines or best practices exist for the crop and/or product, does the operation have a current copy of the document?","e":"There is a current copy of any specific industry guidelines for the crop and/or product, best practice documents and required government regulations. All local and national legislation or guidelines should be accounted for."}},{"id":"1.02.01","sec":"1.02","sEs":"Control de documentos y registros","sEn":"Control of Documents and Records","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un procedimiento escrito de control de documentos (incluyendo registro de control de documentos) que describa cómo se mantendrán, actualizarán y reemplazarán los documentos?","e":"Debe haber un registro de todos los documentos con fechas de emisión y actualización. El procedimiento debe mostrar cómo se codifican, aprueban, emiten y actualizan los documentos controlados, y cómo se controlan las versiones obsoletas. Para registros electrónicos debe detallar gestión de acceso, control de cambios y respaldo."},"en":{"q":"Is there a written document control procedure (including document control register/record) describing how documents will be maintained, updated and replaced?","e":"There should be a record of all documents with issuance and update dates. The procedure should show how controlled documents are written, coded, approved, issued and updated, and how obsolete versions are controlled. For electronic records, detail access management, change control and backup."}},{"id":"1.02.02","sec":"1.02","sEs":"Control de documentos y registros","sEn":"Control of Documents and Records","pts":3,"af":false,"inf":false,"es":{"q":"¿Existe un procedimiento documentado e implementado que requiera que todos los registros se almacenen por un período mínimo de 24 meses (o mayor si es requerido legalmente)?","e":"Debe haber un procedimiento escrito que requiera que todos los registros de inocuidad (incluyendo resultados de pruebas) se retengan por un mínimo de 24 meses. Los registros de productos con vida útil mayor a 24 meses deben retenerse al menos por la vida útil del producto."},"en":{"q":"Is there a documented and implemented procedure that requires all records to be stored for a minimum period of 24 months (or greater if legally required)?","e":"There should be a written procedure requiring all food safety related records (including test results) be retained for a minimum of 24 months. Food safety records for products with shelf-life beyond 24 months should be retained for at least the shelf-life."}},{"id":"1.02.03","sec":"1.02","sEs":"Control de documentos y registros","sEn":"Control of Documents and Records","pts":5,"af":false,"inf":false,"es":{"q":"¿Los documentos y registros de inocuidad, tanto en papel como electrónicos, se crean, editan, almacenan y manejan de manera segura?","e":"Los documentos y registros del programa de inocuidad deben almacenarse de forma segura. Los registros en papel deben generarse con tinta (no lápiz). Para registros electrónicos debe haber control de acceso y respaldo. Los registros deben ser legibles y precisos."},"en":{"q":"Are both paper and electronic food safety related documents and records created, edited, stored and handled in a secure manner?","e":"Documents and records that are part of the food safety program should be stored securely and backed up for electronic files. Paper files should be generated using ink (not pencil). For electronic records, there should be access control and backup. Records should be legible and accurate."}},{"id":"1.02.04","sec":"1.02","sEs":"Control de documentos y registros","sEn":"Control of Documents and Records","pts":3,"af":false,"inf":false,"es":{"q":"¿Los registros se mantienen de manera organizada y recuperable?","e":"Todos los registros y documentos de inocuidad deben mantenerse en un área designada donde puedan recuperarse fácilmente. Deben estar bien organizados y accesibles, incluso si la operación es estacional."},"en":{"q":"Are records maintained in an organized and retrievable manner?","e":"All food safety records and documents should be maintained in a designated area where they can be retrieved readily. Records should be well organized and accessible, even if the operation is seasonal."}},{"id":"1.02.05","sec":"1.02","sEs":"Control de documentos y registros","sEn":"Control of Documents and Records","pts":5,"af":false,"inf":false,"es":{"q":"¿Todos los registros y resultados de pruebas que impactan el programa de inocuidad son verificados por una persona calificada independiente de quien los completó?","e":"Los registros y resultados deben ser revisados y firmados por una persona calificada dentro de 7 días. El verificador es independiente de quien completó los registros. Si se detectan problemas, deben registrarse acciones correctivas."},"en":{"q":"Are all records and test results that can have an impact on the food safety program verified by a qualified person independent of the individual(s) completing the records?","e":"Records and test results should be reviewed and signed off by a qualified person within 7 days. The verifier is independent of the individual completing the records. If any issues are detected, corrective actions should be recorded."}},{"id":"1.03.01","sec":"1.03","sEs":"Procedimientos y acciones correctivas","sEn":"Procedures and Corrective Actions","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un procedimiento escrito y estandarizado para crear Procedimientos Operativos Estándar (POEs) y su contenido?","e":"Los POEs deben tener información de creación y actualización, número de documento, responsable, y detallar qué se debe hacer, cómo, con qué frecuencia, por quién, qué registros se requieren y acciones correctivas inmediatas cuando ocurran deficiencias. Debe haber evidencia clara de que el sistema se está siguiendo."},"en":{"q":"Is there a written and standardized procedure for creating Standard Operating Procedures (SOPs) and their content?","e":"SOPs should have document creation and update information, document number, responsible person, and detail what is to be done, how, how often, by whom, recording requirements and immediate corrective action when deficiencies occur. There should be clear evidence this system is being followed."}},{"id":"1.03.02","sec":"1.03","sEs":"Procedimientos y acciones correctivas","sEn":"Procedures and Corrective Actions","pts":5,"af":false,"inf":false,"es":{"q":"¿Los procedimientos escritos están disponibles para los usuarios relevantes y se mantiene una copia maestra en un archivo central?","e":"Los procedimientos escritos deben estar disponibles para los usuarios y otras partes interesadas involucradas. Una copia maestra de todos los POEs y formatos de registro asociados debe estar ensamblada y almacenada como referencia."},"en":{"q":"Are the written procedures available to relevant users and is a master copy maintained in a central file?","e":"Written procedures should be available to users and other interested parties involved. A master copy of all SOPs and associated recording forms should be assembled and stored as reference."}},{"id":"1.03.03","sec":"1.03","sEs":"Procedimientos y acciones correctivas","sEn":"Procedures and Corrective Actions","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un procedimiento documentado de acción correctiva que describa los requisitos básicos para manejar todas las no conformidades que afectan la inocuidad?","e":"El procedimiento debe delinear cómo la operación gestiona las acciones correctivas: determinación de la causa, plan de acción para abordar problemas inmediatos, acciones correctivas tomadas, desarrollo de acciones preventivas y validación de la acción correctiva."},"en":{"q":"Is there a documented corrective action procedure that describes the basic requirements for handling all non-conformances affecting food safety?","e":"The procedure should outline how the operation manages corrective actions: determination of cause, action plan to address immediate issues, corrective actions taken, development of preventive actions, and validation of corrective action."}},{"id":"1.03.04","sec":"1.03","sEs":"Procedimientos y acciones correctivas","sEn":"Procedures and Corrective Actions","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un sistema de reporte de incidentes, también conocido como Aviso de Ocurrencia Inusual y Registro de Acciones Correctivas (NUOCA)?","e":"Este registro documenta eventos inusuales e infrecuentes, acciones correctivas y preventivas. Ejemplos: hallazgos de objetos extraños, resultados fuera de especificación, derrames químicos, cortes de energía, problemas de empaque, rotura de vidrio, incendios, desastres naturales, etc."},"en":{"q":"Is there an incident reporting system, also known as a Notice(s) of Unusual Occurrence and Corrective Actions Log (NUOCA)?","e":"This record documents unusual and infrequent events, remedial and preventive actions. Examples: foreign object findings, out of specification results, chemical spills, power outages, packaging issues, glass breakage, fires, natural disasters, etc."}},{"id":"1.04.01","sec":"1.04","sEs":"Inspecciones internas y externas","sEn":"Internal and External Inspections","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe un procedimiento documentado para la realización de auditorías internas, incluyendo frecuencia y cobertura de todos los procesos que impactan la inocuidad?","e":"El procedimiento debe cubrir la inspección de los sitios, las prácticas implementadas, los documentos requeridos, los registros generados, el sistema de registro, la frecuencia de las auditorías internas e identificación del responsable de realizarlas. Referencia cruzada con capacitación del auditor interno."},"en":{"q":"Is there a documented procedure for how internal audits are to be performed at the operations, including frequency and covering all processes impacting food safety?","e":"The procedure should cover inspection of sites, practices in place, related documents required, records generated, recording system, frequency of internal audits and identification of person(s) responsible. Cross reference internal auditor(s) training."}},{"id":"1.04.02","sec":"1.04","sEs":"Inspecciones internas y externas","sEn":"Internal and External Inspections","pts":15,"af":false,"inf":false,"es":{"q":"¿Existe evidencia documentada de las auditorías internas realizadas, detallando hallazgos y acciones correctivas?","e":"Los registros deben incluir fecha de auditoría, nombre del auditor interno, alcance, justificación de respuestas (no solo √ o S/N), detallando deficiencias encontradas y acciones correctivas tomadas. Se debe usar una lista de verificación que cubra todas las secciones de la auditoría PrimusGFS."},"en":{"q":"Is there documented evidence of the internal audits performed, detailing findings and corrective actions?","e":"Records should include date of audit, internal auditor name, scope, justification for answers (not just √ or Y/N), detailing deficiencies found and corrective actions taken. An audit checklist covering all PrimusGFS sections should be used."}},{"id":"1.04.03","sec":"1.04","sEs":"Inspecciones internas y externas","sEn":"Internal and External Inspections","pts":3,"af":false,"inf":false,"es":{"q":"¿Existen procedimientos escritos para el manejo de inspecciones regulatorias?","e":"Deben existir procedimientos escritos para manejar inspecciones regulatorias de inocuidad disponibles para los trabajadores. Deben incluir reglas para acompañar inspecciones, espacio para reuniones, reglas sobre muestras y fotografías, seguimiento posterior y requisitos de acciones correctivas."},"en":{"q":"Are there written procedures for handling regulatory inspections?","e":"Written procedures for handling food safety related regulatory inspections should be available. Should include rules for accompanying inspections, meeting space, rules on samples and photographs, follow-up procedures, and corrective action requirements."}},{"id":"1.04.04","sec":"1.04","sEs":"Inspecciones internas y externas","sEn":"Internal and External Inspections","pts":5,"af":false,"inf":false,"es":{"q":"¿Existen registros de inspecciones regulatorias y/o inspecciones contratadas, respuestas de la empresa y acciones correctivas?","e":"Los reportes de inspecciones previas de inocuidad deben estar en archivo y cualquier deficiencia señalada debe haber sido respondida (fecha de respuesta, acción tomada y firma). Las inspecciones incluyen regulatorias y auditorías de terceros."},"en":{"q":"Are there records of regulatory inspections and/or contracted inspections, company responses and corrective actions, if any?","e":"Reports of previous food safety inspections are on file and any deficiencies noted have been responded to (date of response, action taken, and signature). Inspections include regulatory and third-party audits."}},{"id":"1.04.05","sec":"1.04","sEs":"Inspecciones internas y externas","sEn":"Internal and External Inspections","pts":10,"af":false,"inf":false,"es":{"q":"¿Existen procedimientos documentados de calibración y/o verificación de precisión para los dispositivos de medición y monitoreo usados en las operaciones relacionados con la seguridad del producto?","e":"Los equipos de medición y monitoreo relacionados con la inocuidad deben estar identificados y tener POEs disponibles. Los procedimientos de calibración deben ser trazables a un estándar nacional o internacional, describir la frecuencia de prueba, el método y el rango aceptable de variación."},"en":{"q":"Are there documented calibration and/or accuracy verification procedures for measuring and monitoring devices used in the operations that are related to the safety of the product?","e":"Equipment used for measuring and monitoring processes related to food safety should be identified with SOPs available. Calibration procedures should be traceable to a national or international standard, describe frequency, testing method and acceptable range of variation."}},{"id":"1.04.06","sec":"1.04","sEs":"Inspecciones internas y externas","sEn":"Internal and External Inspections","pts":5,"af":false,"inf":false,"es":{"q":"¿Se mantienen registros de calibración y/o verificación de precisión consistentes con los requisitos delineados en los POEs para instrumentos y dispositivos de medición que requieren calibración?","e":"Los registros deben estar disponibles para todo el equipo aplicable y considerar: identificación del equipo, fecha, frecuencia de prueba, método, resultado (variación) y acciones correctivas. Tanto las calibraciones internas como externas deben estar documentadas."},"en":{"q":"Are calibration and/or accuracy verification records maintained and are they consistent with the requirements outlined in the SOP(s) for instruments and measuring devices requiring calibration?","e":"Records should be available for all applicable equipment considering: equipment identification, date, testing frequency, method, result (variation), and corrective actions. Both internal and external calibrations should be documented and on file."}},{"id":"1.05.01","sec":"1.05","sEs":"Liberación de artículos/producto","sEn":"Release of Items/Product","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un procedimiento documentado de liberación de producto disponible?","e":"Los procedimientos de liberación aseguran que un lote solo se libere para embarque o cosecha cuando cumple con los estándares acordados o requisitos de pruebas. Los productos no deben liberarse sin asegurar que las evaluaciones necesarias se hayan realizado."},"en":{"q":"Is there a documented product release procedure available?","e":"Product release procedures ensure that a lot is only released for shipment or harvest when it meets agreed standards or testing requirements. Products should not be released without assuring necessary evaluations have been performed."}},{"id":"1.05.02","sec":"1.05","sEs":"Liberación de artículos/producto","sEn":"Release of Items/Product","pts":5,"af":false,"inf":false,"es":{"q":"¿Se mantienen registros de liberaciones de producto en archivo?","e":"Los registros deben mostrar evidencia documentada de que todo producto embarcado y cosechado se libera solo cuando el procedimiento de liberación se ha completado y el producto ha sido aprobado por personal autorizado."},"en":{"q":"Are there records of product releases kept on file?","e":"Records should show documented evidence that all product shipped and harvested is released only when the release procedure has been completed and the product has been signed off by authorized personnel."}},{"id":"1.05.03","sec":"1.05","sEs":"Liberación de artículos/producto","sEn":"Release of Items/Product","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un procedimiento documentado para el manejo de artículos en retención y rechazados?","e":"El procedimiento debe explicar cómo se manejan los artículos rechazados o en retención, incluyendo la liberación. Debe identificar quién está autorizado para determinar la disposición, cómo se identifican y separan los artículos afectados."},"en":{"q":"Is there a documented procedure for handling on hold and rejected items?","e":"The procedure should explain how rejected or on hold items are handled, including release. Should identify who is authorized to determine disposition, how affected items are identified and separated."}},{"id":"1.05.04","sec":"1.05","sEs":"Liberación de artículos/producto","sEn":"Release of Items/Product","pts":5,"af":false,"inf":false,"es":{"q":"¿Se mantienen registros del manejo de artículos en retención y rechazados?","e":"Los registros deben incluir: fecha y hora, cantidad de producto afectado, razón de la retención/rechazo, nombre de quien lo colocó, detalles de la disposición del producto y firma de la persona autorizada para liberar."},"en":{"q":"Are there records of the handling of on hold and rejected items kept on file?","e":"Records should include: date and time, amount of product affected, reason for hold/rejection, person who placed it, details of product disposition, date, actions taken, and authorized person signature."}},{"id":"1.05.05","sec":"1.05","sEs":"Liberación de artículos/producto","sEn":"Release of Items/Product","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe un procedimiento documentado para el manejo de quejas y retroalimentación de clientes y compradores sobre inocuidad, junto con registros, respuestas de la empresa y acciones correctivas?","e":"El procedimiento debe requerir registro de: fecha/hora, quién hizo la queja, información de contacto, descripción del producto, cantidad, código, naturaleza de la queja, acciones correctivas y acciones para prevenir reocurrencia. Donde sea apropiado, se debe realizar análisis de tendencias."},"en":{"q":"Is there a documented procedure for dealing with customer and buyer food safety complaints/feedback along with records and company responses, including corrective actions?","e":"The procedure should require recording: date/time, who made the complaint, contact info, product description, amount, code, nature of complaint, corrective actions, and actions to prevent reoccurrence. Where appropriate, a trend analysis should be performed."}},{"id":"1.06.01","sec":"1.06","sEs":"Monitoreo y control de proveedores","sEn":"Supplier/Service Provider Monitoring & Control","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe un procedimiento escrito que detalle cómo se evalúan, aprueban y verifican continuamente los proveedores y prestadores de servicio, incluyendo monitoreo?","e":"El procedimiento debe incluir indicadores para la toma de decisiones (incluyendo peligros de inocuidad), elementos que deben cumplir los proveedores, requisitos de monitoreo para permanecer aprobados, métodos de suspensión y desaprobación. Debe detallar requisitos mínimos para trabajar con proveedores de emergencia no aprobados."},"en":{"q":"Is there a written procedure detailing how suppliers and service providers are evaluated, approved, and include the ongoing verification activities including monitoring?","e":"The procedure should include indicators for decision making (including food safety hazards), elements providers should comply with, monitoring requirements to remain approved, and methods for suspending and un-approving. Should detail minimum requirements for emergency unapproved suppliers."}},{"id":"1.06.02","sec":"1.06","sEs":"Monitoreo y control de proveedores","sEn":"Supplier/Service Provider Monitoring & Control","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe una lista de proveedores y prestadores de servicio aprobados, incluyendo justificación para el uso de proveedores de emergencia (temporales)?","e":"Debe haber una lista de proveedores y prestadores de servicio aprobados. Todos los productos, ingredientes, materiales y servicios relacionados con la inocuidad deben obtenerse de entidades aprobadas. Las excepciones deben tener aprobación justificada y documentada de la gerencia."},"en":{"q":"Is there a list of approved suppliers and service providers including justification for use of any emergency (temporary) suppliers or providers?","e":"There should be a list of approved suppliers and service providers. All incoming products, ingredients, materials and services that relate to food safety should be sourced from approved entities. Exceptions should have justified and documented management approval."}},{"id":"1.06.03","sec":"1.06","sEs":"Monitoreo y control de proveedores","sEn":"Supplier/Service Provider Monitoring & Control","pts":10,"af":false,"inf":false,"es":{"q":"¿Existen especificaciones escritas actuales de inocuidad para todos los productos, ingredientes, materiales entrantes, servicios proporcionados en sitio y servicios subcontratados?","e":"Debe haber especificaciones escritas, detalladas y actualizadas basadas en principios científicos sólidos para todos los materiales entrantes, servicios en sitio y servicios subcontratados que afecten la inocuidad. Las especificaciones deben revisarse al menos anualmente."},"en":{"q":"Are there current written food safety related specifications for all incoming products, ingredients, materials, services provided on-site, and outsourced services?","e":"There should be written, detailed, up-to-date specifications based on sound scientific principles for all incoming materials, services provided on-site, and outsourced services that affect food safety. Specifications should be reviewed at least annually."}},{"id":"1.06.04","sec":"1.06","sEs":"Monitoreo y control de proveedores","sEn":"Supplier/Service Provider Monitoring & Control","pts":15,"af":false,"inf":false,"es":{"q":"¿La organización tiene evidencia documentada de que todos los productos entrantes, ingredientes, materiales y proveedores de servicios cumplen con los requisitos de aprobación y las actividades de verificación se están siguiendo?","e":"La organización debe tener la documentación requerida para proveedores aprobados asegurando que cumplen con los procedimientos de aprobación establecidos, contratos, especificaciones, requisitos regulatorios y guías de mejores prácticas."},"en":{"q":"Does the organization have documented evidence to ensure that all incoming products, ingredients, materials, services provided on-site, and outsourced service suppliers comply with the approval requirements and that all supplier verification activities are being followed?","e":"The organization should have required documentation for approved suppliers ensuring they comply with established approval procedures, contracts, specifications, regulatory requirements and best practice guidelines."}},{"id":"1.06.05","sec":"1.06","sEs":"Monitoreo y control de proveedores","sEn":"Supplier/Service Provider Monitoring & Control","pts":5,"af":false,"inf":false,"es":{"q":"¿Donde se realizan pruebas de inocuidad por laboratorios de servicio, son estos laboratorios con licencia y/o acreditados (ej. ISO 17025 o equivalente)?","e":"Las pruebas de inocuidad realizadas por laboratorios de servicio deben ser hechas por laboratorios actualmente permitidos, con licencia y/o acreditados para los alcances de trabajo. Debe haber evidencia documentada de estas licencias y/o acreditaciones."},"en":{"q":"Where food safety related testing is being performed by laboratory service providers, are these licensed and/or accredited laboratories (e.g., ISO 17025 or equivalent)?","e":"Food safety testing performed by laboratory service providers should be done by currently permitted, licensed and/or accredited laboratories for the scope(s) of work. Documented evidence of these licenses/accreditations should be available."}},{"id":"1.07.01","sec":"1.07","sEs":"Trazabilidad y retiro","sEn":"Traceability and Recall","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe un documento que indique cómo funciona el sistema de rastreo del producto de la empresa, permitiendo rastreo hacia atrás y hacia adelante en caso de un retiro potencial?","e":"El sistema debe poder rastrear hacia atrás hasta los proveedores de materiales (incluyendo semillas y empaques), y rastrear hacia adelante indicando qué clientes recibieron los productos. Usualmente se logra mediante códigos de lote. Donde aplique la Regla de Trazabilidad de FDA, se deben registrar los KDEs."},"en":{"q":"Is there a document that indicates how the company product tracking system works, thereby enabling trace back and trace forward to occur in the event of a potential recall issue?","e":"The system should trace back to supplier(s) of materials (including seeds and packaging), and trace forward indicating which customer(s) received products. Usually accomplished by lot coding. Where FDA Traceability Rule applies, Key Data Elements should be recorded."}},{"id":"1.07.02","sec":"1.07","sEs":"Trazabilidad y retiro","sEn":"Traceability and Recall","pts":15,"af":false,"inf":false,"es":{"q":"¿La organización tiene un programa documentado de retiro que incluya procedimientos, roles del equipo de retiro, datos de contacto, listados de contactos externos, requisitos de verificación de efectividad, explicación de clases de retiro y manejo de producto retirado?","e":"Debe haber un procedimiento escrito describiendo cómo realizar un retiro de producto, lista de miembros del equipo con datos de contacto, responsabilidades y suplentes, referencia a listados de contacto de clientes y proveedores, manejo del producto retirado y explicación de leyes relevantes."},"en":{"q":"Does the organization have a documented recall program including procedures, recall team roles and contact details, external contact listings, requirement for recall effectiveness checks, explanation of different recall classes and handling of recalled product?","e":"There should be a written procedure for product recall, list of recall team members with contact details, responsibilities and alternates, customer and supplier contact details, handling of recalled product, and explanation of relevant recall classes and laws."}},{"id":"1.07.03","sec":"1.07","sEs":"Trazabilidad y retiro","sEn":"Traceability and Recall","pts":10,"af":false,"inf":false,"es":{"q":"¿Se realizan y documentan pruebas de los procedimientos de retiro (incluyendo rastreo hacia atrás) al menos cada seis meses, y la empresa puede demostrar capacidad de rastrear materiales efectivamente?","e":"Las pruebas de retiro deben realizarse al menos cada 6 meses (para temporadas cortas de 6 meses o menos, solo se requiere una prueba). La documentación debe indicar fecha, hora, producto, escenario, cantidad producida, lotes afectados, cantidad localizada y porcentaje localizado. Debe incluir copias de documentación de soporte del rastreo."},"en":{"q":"Is testing of recall procedures (including traceback) performed and documented at least every six months, and the company can demonstrate the ability to trace materials effectively?","e":"Testing should be performed at least every 6 months (for short seasons of 6 months or less, only one test required). Documentation should indicate date, time, product, scenario, amount produced, affected lots, amount located and percent located. Should include supporting trace documentation."}},{"id":"1.08.01","sec":"1.08","sEs":"Contaminación no intencional","sEn":"Non-Intentional Contamination","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe una evaluación escrita de vulnerabilidad al fraude alimentario (FFVA) y un plan de protección para todos los tipos de fraude, incluyendo todos los productos entrantes y salientes?","e":"Debe haber una evaluación de vulnerabilidad y plan de protección integral desarrollado por personal con conocimiento apropiado, cubriendo todos los tipos de fraude alimentario: peligros económicamente motivados, sustancias adulterantes, etiquetado incorrecto, robo, manipulación, simulación, desvío, contrafalsificación."},"en":{"q":"Is there a written food fraud vulnerability assessment (FFVA) and protection plan for all types of fraud, including all incoming and outgoing products?","e":"There should be a vulnerability assessment and comprehensive protection plan developed by personnel with appropriate knowledge, covering all types of food fraud: economically motivated hazards, adulterant substances, mislabeling, theft, tampering, simulation, diversion, counterfeiting."}},{"id":"1.08.02","sec":"1.08","sEs":"Contaminación no intencional","sEn":"Non-Intentional Contamination","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe una evaluación escrita de vulnerabilidad de defensa alimentaria y un plan de defensa alimentaria basado en los riesgos asociados con la operación?","e":"La empresa debe tener un plan documentado de defensa alimentaria con una evaluación escrita de vulnerabilidad y controles para los riesgos identificados. Áreas de alto riesgo incluyen: acceso al sitio, personal, visitantes, contratistas, computadoras, recepción de materiales, camiones, fuentes de agua, áreas de almacenamiento, áreas de producción, áreas de embarque."},"en":{"q":"Is there a written food defense vulnerability assessment and food defense plan based on the risks associated with the operation?","e":"The company should have a documented food defense plan with a written vulnerability assessment and controls for identified risks. High-risk areas include: site access, personnel, visitors, contractors, computers, material receipt, trucks, water sources, storage areas, production areas, shipping areas."}},{"id":"1.08.03","sec":"1.08","sEs":"Contaminación no intencional","sEn":"Non-Intentional Contamination","pts":5,"af":false,"inf":false,"es":{"q":"¿Se mantienen registros asociados con el plan de defensa alimentaria y sus procedimientos, incluyendo registros de monitoreo, acción correctiva y verificación?","e":"Los registros requeridos en el plan de defensa alimentaria deben mantenerse de acuerdo con los detalles del plan y sus procedimientos asociados. Estos registros también están sujetos a los requisitos de control de documentos y registros de este módulo."},"en":{"q":"Are records associated with the food defense plan and its procedures being maintained, including monitoring, corrective action and verification records (where appropriate)?","e":"Records required in the food defense plan should be maintained in accordance with the plan details and associated procedures. These records are also subject to document control and records requirements of this module."}},{"id":"1.08.04","sec":"1.08","sEs":"Contaminación no intencional","sEn":"Non-Intentional Contamination","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un plan documentado de gestión de crisis?","e":"Los planes de gestión de crisis son pasos documentados para ayudar a planificar, preparar y abordar eventos disruptivos. Deben listar eventos conocidos (huracanes, terremotos, incendios, derrames químicos, ataques cibernéticos, vandalismo, apagones), identificar un equipo de crisis, contactos de emergencia, criterios, sistemas de monitoreo y plan de acción. El equipo debe reunirse al menos cada 12 meses para revisar, probar y verificar el plan."},"en":{"q":"Is there a documented crisis management plan?","e":"Crisis management plans are documented steps to help plan, prepare and address disruptive events. Should list known events (hurricanes, earthquakes, fires, chemical spills, cyber attacks, vandalism, power outages), identify a crisis team, emergency contacts, criteria, monitoring systems and action plan. Team should meet at least every 12 months to review, test and verify."}},{"id":"1.08.05","sec":"1.08","sEs":"Contaminación no intencional","sEn":"Non-Intentional Contamination","pts":3,"af":false,"inf":false,"es":{"q":"¿Existe una lista actual de números telefónicos de emergencia para la gerencia, autoridades policiales y agencias regulatorias apropiadas?","e":"La empresa debe tener una lista actual de números telefónicos de emergencia disponible para la gerencia, autoridades policiales y agencias regulatorias apropiadas."},"en":{"q":"Is there a current list of emergency contact phone numbers for management, law enforcement and appropriate regulatory agencies?","e":"The company should have a current list of emergency contact phone numbers available for company management, law enforcement and appropriate regulatory agencies."}},{"id":"1.08.06","sec":"1.08","sEs":"Contaminación no intencional","sEn":"Non-Intentional Contamination","pts":3,"af":false,"inf":false,"es":{"q":"¿Se requiere que visitantes y contratistas de las operaciones de la empresa se adhieran a los procedimientos de defensa alimentaria?","e":"Los visitantes y contratistas deben firmar un registro al llegar a la operación, donde acuerdan cumplir con los requisitos de defensa alimentaria de la empresa para visitantes y contratistas."},"en":{"q":"Are visitors and contractors to the company operations required to adhere to food defense procedures?","e":"Visitors and contractors should be required to sign a log when arriving to the operation, where they are agreeing to meet the company visitor and contractor food defense requirements."}}]},"MOD-4":{"nEs":"Cuadrilla de Cosecha — Buenas Prácticas Agrícolas","nEn":"Harvest Crew — Good Agricultural Practices","opt":false,"noSc":false,"qs":[{"id":"4.01.01","sec":"4.01","sEs":"General","sEn":"General","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe una persona capacitada en el sitio, responsable del programa de inocuidad de la operación?","e":"Debe haber una persona(s) capacitada en sitio responsable del programa de inocuidad (referencia cruzada con 1.01.02). Deben tener capacitación formal documentada, o haber sido capacitadas por alguien con credenciales formales documentadas en temas de inocuidad relevantes. La capacitación debe cumplir todos los requisitos locales y nacionales aplicables."},"en":{"q":"Is there a trained on-site person(s) responsible for the operation's food safety program?","e":"There should be a trained on-site person responsible for the food safety program. They should have documented formal training or be trained by someone with documented formal credentials in relevant food safety topics. Training should meet all applicable local and national requirements."}},{"id":"4.01.02","sec":"4.01","sEs":"General","sEn":"General","pts":15,"af":false,"inf":false,"es":{"q":"¿La operación tiene políticas escritas de inocuidad, higiene y salud que cubran al menos: higiene y salud de trabajadores y visitantes, infantes y niños pequeños, presencia de animales en áreas de cultivo y almacenamiento, materia fecal, producto caído y sangre o fluidos corporales?","e":"Deben existir políticas escritas de inocuidad alimentaria con respecto a higiene personal de trabajadores y visitantes, BPA y requisitos de salud. Las políticas deben cubrir: lavado de manos, comer/beber/fumar, vestimenta, materiales extraños, cortaduras/heridas, enfermedades, no infantes/niños en áreas de cultivo, qué hacer ante materia fecal, producto caído y contacto con sangre o fluidos corporales. Todos los trabajadores deben firmar que entienden y acuerdan cumplirlas."},"en":{"q":"Does the operation have written food safety hygiene and health rules covering at least worker and visitor hygiene and health, infants and toddlers, animal presence in growing and storage areas, fecal matter, dropped product, blood and bodily fluids?","e":"Written food safety rules regarding personal hygiene, GAPs and health requirements. Rules should cover: hand washing, eating/drinking/smoking, clothing, foreign material, cuts/wounds, illness, no infants/toddlers in growing areas, what to do with fecal matter, dropped product, and blood/bodily fluids contact. All workers must sign confirming they understand and agree to comply."}},{"id":"4.02.01","sec":"4.02","sEs":"Inspección","sEn":"Inspection","pts":5,"af":false,"inf":false,"es":{"q":"¿Existen registros de inspecciones pre-cosecha y muestran que el bloque actual (o área codificada) está liberado para cosecha? Si no hay inspecciones pre-cosecha, ir a 4.02.02.","e":"Una inspección pre-cosecha debe haberse realizado no más de 7 días antes de la cosecha y debe mostrar si hay restricciones de cosecha (ej. resultados de pruebas pre-cosecha, evidencia de intrusión animal, cambios en condiciones climáticas, eventos de aplicación de pesticidas). La cuadrilla de cosecha puede no tener copia de la inspección, pero debe tener un documento indicando qué bloques han sido inspeccionados y liberados."},"en":{"q":"Are there records of pre-harvest inspections and do they show that the current block (or coded area) is cleared for harvest? If no pre-harvest inspections, go to 4.02.02.","e":"A pre-harvest block inspection should have been performed no more than 7 days prior to harvest and show if there are harvesting restrictions (pre-harvest testing results, animal intrusion evidence, weather changes, pesticide application events). Harvest crew may not have actual inspection copy but should have document indicating which blocks are cleared."}},{"id":"4.02.01a","sec":"4.02","sEs":"Inspección","sEn":"Inspection","pts":15,"af":false,"inf":false,"es":{"q":"¿Donde las inspecciones pre-cosecha han descubierto problemas, se han identificado claramente las zonas de amortiguamiento y al momento de la auditoría, se están respetando?","e":"Donde las inspecciones pre-cosecha han descubierto problemas (ej. inundaciones, intrusión animal) deben implementarse zonas de amortiguamiento (ej. 30 pies/9.1m desde áreas inundadas, 5 pies/1.5m desde evidencia de actividad de plagas). Use zonas de amortiguamiento mayores si las leyes nacionales o locales son más estrictas."},"en":{"q":"Where pre-harvest inspections have discovered issues, have buffer zones been clearly identified, and at time of audit, are those buffer zones being respected?","e":"Where pre-harvest inspections have discovered issues (flooding, animal intrusion), buffer zones should be implemented (30ft/9.1m from flooded areas, 5ft/1.5m from pest activity evidence). Use larger buffer zones if national/local laws are more stringent."}},{"id":"4.02.02","sec":"4.02","sEs":"Inspección","sEn":"Inspection","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe un registro de inspección pre-operación?","e":"Las inspecciones pre-operación, justo antes del inicio, deben identificar problemas potenciales con la operación de cosecha, incluyendo higiene del equipo, herramientas y trabajadores. Estas inspecciones y acciones correctivas deben registrarse. El uso de verificaciones de monitoreo de superficies (ej. ATP) son práctica ideal y si se usan, deben registrarse adecuadamente junto con las acciones correctivas requeridas."},"en":{"q":"Is there a pre-operation inspection log?","e":"Pre-operation inspections just prior to start-up should identify potential problems with the harvesting operation, including equipment hygiene, tool hygiene, and worker hygiene. These inspections and corrective actions should be recorded. Use of surface monitoring checks (e.g., ATP) are ideal practice and if used, should be properly recorded along with required corrective actions."}},{"id":"4.03.01","sec":"4.03","sEs":"Capacitación","sEn":"Training","pts":15,"af":false,"inf":false,"es":{"q":"¿Existe un programa de capacitación en higiene de inocuidad alimentaria que cubra trabajadores nuevos y existentes, y existen registros de estos eventos?","e":"Debe existir un programa formal de capacitación y registros para informar a los trabajadores de las reglas actuales de la empresa sobre higiene. La capacitación debe realizarse en el idioma de los trabajadores. La frecuencia debe ser al inicio de la temporada y luego al menos trimestralmente. Los temas incluyen: lavado de manos, ropa protectora, reconocimiento y reporte de lesiones y enfermedades, sangre y fluidos corporales, joyería, producto caído, intrusión de animales, defensa alimentaria. Deben existir registros de los trabajadores que asistieron."},"en":{"q":"Is there a food safety hygiene training program covering new and existing workers and are there records of these training events?","e":"Formal training program and records informing workers of company hygiene rules. Training in workers' language, at minimum quarterly. Topics include: hand washing, protective clothing, injury/illness reporting, blood/bodily fluids, jewelry, dropped product, animal intrusion, food defense. Records of attendees required."}},{"id":"4.03.02","sec":"4.03","sEs":"Capacitación","sEn":"Training","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un programa de capacitación documentado con registros de capacitación para los trabajadores de saneamiento, incluyendo mejores prácticas y detalles del uso de químicos?","e":"La capacitación en saneamiento debe asegurar que los trabajadores entiendan la importancia del saneamiento adecuado, la eficacia de la limpieza, cómo usar los químicos de limpieza y cómo entender los Procedimientos Operativos Estándar de Saneamiento (POES). Los registros deben tener claramente indicados los temas, capacitadores y materiales."},"en":{"q":"Is there a documented training program with training logs for the sanitation workers, including best practices and chemical use details?","e":"Sanitation training should ensure workers understand importance of proper sanitation, cleaning efficacy, how to use cleaning chemicals and understand Sanitation SOPs. Training logs should have clearly defined topics, trainers and materials."}},{"id":"4.03.03","sec":"4.03","sEs":"Capacitación","sEn":"Training","pts":10,"af":false,"inf":false,"es":{"q":"¿Existen procedimientos escritos y comunicados que requieran que los manipuladores de alimentos reporten cortaduras o raspaduras y/o enfermedades que puedan ser un riesgo de contaminación, e incluyen requisitos de reincorporación al trabajo?","e":"Deben existir procedimientos documentados y comunicados a los manipuladores de alimentos, requiriéndoles reportar cortaduras, raspaduras y/o enfermedades que puedan representar un riesgo de contaminación cruzada. Los procedimientos deben indicar requisitos de reincorporación al trabajo, a quién reportar y las acciones apropiadas."},"en":{"q":"Are there written and communicated procedures requiring food handlers to report cuts or grazes and/or illnesses that might be a contamination risk, including return to work requirements?","e":"Documented procedures communicated to food handlers requiring them to report cuts, grazes and/or illnesses that might be a food safety risk. Procedures should indicate return to work requirements, who to report to and appropriate actions."}},{"id":"4.03.04","sec":"4.03","sEs":"Capacitación","sEn":"Training","pts":3,"af":false,"inf":false,"es":{"q":"¿Existen registros de no conformidad de inocuidad de los trabajadores y acciones correctivas asociadas (incluyendo registros de recapacitación)?","e":"Deben existir registros que cubran cuando se descubre que los trabajadores no siguen los requisitos de inocuidad. Estos registros también deben mostrar las acciones correctivas y evidencia de que se ha realizado recapacitación cuando sea relevante."},"en":{"q":"Are there worker food safety non-conformance records and associated corrective actions (including retraining records)?","e":"Records covering when workers are found not following food safety requirements. Records should show corrective actions and evidence that retraining has occurred where relevant."}},{"id":"4.04.01","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":15,"af":true,"inf":false,"es":{"q":"¿Las instalaciones sanitarias son adecuadas en número y ubicación? FALLA AUTOMÁTICA si no se cumple.","e":"Deben existir instalaciones sanitarias disponibles y accesibles para todos los trabajadores. Al menos 1 instalación por cada 20 trabajadores o según las directrices nacionales/locales más estrictas. La ubicación debe ser dentro de 1/4 de milla o 5 minutos caminando del lugar donde se encuentran los trabajadores. Un viaje de 5 minutos en auto no es aceptable mientras se cosecha activamente con grupos de 3 o más trabajadores. FALLA AUTOMÁTICA si son insuficientes o inadecuadas."},"en":{"q":"Are toilet facilities adequate in number and location? AUTOMATIC FAILURE if not met.","e":"Toilet facilities should be available and accessible to all workers. At least one toilet per 20 workers or per prevailing national/local guidelines. Placement within 1/4 mile or 5 minutes walking distance. A 5-minute drive is not acceptable while harvesting with 3 or more workers. AUTOMATIC FAILURE if insufficient or inadequate."}},{"id":"4.04.01a","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":15,"af":false,"inf":false,"es":{"q":"¿Las instalaciones sanitarias están ubicadas donde no representan riesgo de contaminación para el producto, empaques, equipos, fuentes de agua y áreas de cultivo?","e":"La ubicación debe prevenir contaminación al producto, empaque, equipo, fuentes de agua y áreas de cultivo. Las unidades portátiles deben tener una distancia mínima de amortiguamiento de 15 pies (4.5m) desde el borde del cultivo en caso de derrame. Si no se puede lograr esta distancia, se deben realizar inspecciones diarias documentadas."},"en":{"q":"Are toilet facilities located where they are not a risk of contamination to product, packaging, equipment, water sources and growing areas?","e":"Placement should prevent contamination to product, packaging, equipment, water sources and growing areas. Portable units should have minimum 15ft (4.5m) buffer distance from crop edge in case of spill. If buffer cannot be achieved, daily documented inspections must be conducted."}},{"id":"4.04.01b","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Las instalaciones sanitarias están diseñadas y mantenidas para prevenir contaminación (libres de grietas y fugas)?","e":"Las instalaciones deben estar libres de grietas y fugas. Los tanques de retención de desechos deben estar diseñados y mantenidos para prevenir contaminación. Los tanques deben estar libres de fugas, grietas y construidos de materiales duraderos (ej. plástico). Cada unidad debe ventilarse al exterior. Los baños de fosa no pueden considerarse adecuados para prevenir contaminación."},"en":{"q":"Are toilet facilities designed and maintained to prevent contamination (e.g., free from leaks and cracks)?","e":"Toilet facilities should be free from cracks and leaks. Waste holding tanks must be designed and maintained properly to prevent contamination. Tanks should be free of leaks, cracks and constructed of durable materials (e.g., plastic). Each toilet ventilated to outside air. Pit toilets cannot prevent contamination."}},{"id":"4.04.01c","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":3,"af":false,"inf":false,"es":{"q":"¿Las instalaciones sanitarias están construidas de materiales fáciles de limpiar?","e":"Las instalaciones sanitarias deben estar construidas de materiales no porosos que sean fáciles de limpiar y sanitizar. Los pisos, paredes, techo, divisiones y puertas deben estar hechos de un acabado que pueda limpiarse fácilmente."},"en":{"q":"Are toilet facilities constructed of materials that are easy to clean?","e":"Toilet facilities should be constructed of non-porous materials that are easy to clean and sanitize. Floors, walls, ceiling, partitions and doors should be made of a finish that can be easily cleaned."}},{"id":"4.04.01d","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Las instalaciones sanitarias están abastecidas con papel de baño y el papel de baño se mantiene adecuadamente?","e":"El papel de baño debe proporcionarse en un soporte adecuado en cada instalación sanitaria. El papel de baño debe mantenerse adecuadamente (no almacenado en el suelo o en los urinarios)."},"en":{"q":"Are toilet facilities supplied with toilet paper and is toilet paper maintained properly?","e":"Toilet paper should be provided in a suitable holder in each toilet facility. Toilet paper should be maintained properly (not stored on the floor or in the urinals)."}},{"id":"4.04.01e","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Donde se usan, existe un procedimiento documentado para vaciar los tanques de retención de desechos de manera higiénica y previniendo contaminación?","e":"Los tanques de retención deben vaciarse, bombearse y limpiarse de manera que evite contaminación al producto, empaque, equipo, sistemas de agua y áreas de cultivo. El equipo de bombeo debe estar en buen funcionamiento. El procedimiento debe existir e incluir un plan de respuesta para derrames mayores, indicar dónde se disponen los desechos bombeados y requerir comunicación al responsable del programa de inocuidad."},"en":{"q":"Where used, is there a documented procedure for emptying waste holding tanks in a hygienic manner preventing contamination?","e":"Waste holding tanks should be emptied, pumped and cleaned in a manner to avoid contamination. A documented procedure should exist including a response plan for major leaks or spills, indicating where pumped waste is disposed, and requiring communication to the food safety program responsible."}},{"id":"4.04.01f","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":10,"af":false,"inf":false,"es":{"q":"¿Las instalaciones sanitarias y las estaciones de lavado de manos están limpias y existen registros que muestren que la limpieza, el servicio y el abastecimiento ocurren regularmente?","e":"Las instalaciones y estaciones de lavado de manos deben estar abastecidas, con servicio y limpias/sanitizadas regularmente. Los registros (contratados, internos o ambos) deben estar disponibles mostrando que la limpieza, servicio y abastecimiento ocurren regularmente. El tejido sucio debe tirarse al baño/ponerse en el tanque de retención (no en cestos de basura ni en el suelo)."},"en":{"q":"Are the toilet facilities and hand washing stations clean and are there records showing cleaning, servicing and stocking occurring regularly?","e":"Toilet facilities and hand washing stations should be stocked, serviced, cleaned and sanitized regularly. Records (contracted, in-house or both) should show cleaning, servicing and stocking occur regularly. Soiled tissue should be flushed down the toilet/placed in holding tank."}},{"id":"4.04.02","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿La señalización de lavado de manos está publicada apropiadamente?","e":"Los letreros de lavado de manos (multilingüe o pictogramas) deben publicarse como recordatorio para lavarse las manos antes y después de comer, al regresar al trabajo y después de usar el baño. Deben ser permanentes y colocados en áreas clave (ej. en baños, áreas de descanso)."},"en":{"q":"Is hand washing signage posted appropriately?","e":"Hand washing signs (multi-lingual or pictograms) should be posted as reminders to wash hands before and after eating, returning to work and after using the toilet. Signs should be permanent and placed in key areas (toilets, break areas)."}},{"id":"4.04.03","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":15,"af":true,"inf":false,"es":{"q":"¿Las estaciones de lavado de manos son adecuadas en número y ubicadas apropiadamente para el acceso y monitoreo de uso de los trabajadores? FALLA AUTOMÁTICA si no se cumple.","e":"Debe haber un número adecuado de estaciones de lavado de manos en funcionamiento (1 por cada 20 personas en el sitio), disponibles para todos los trabajadores y visitantes. Sin contacto con las manos es el sistema óptimo. Las estaciones deben ser visibles y estar dentro de 1/4 de milla o 5 minutos caminando. FALLA AUTOMÁTICA."},"en":{"q":"Are hand washing stations adequate in number and appropriately located for worker access and monitoring usage? AUTOMATIC FAILURE if not met.","e":"Adequate number of hand washing stations (1 per 20 people on site), available to all workers and visitors. Hands free is optimum system. Visible and within 1/4 mile or 5 minutes walking distance. AUTOMATIC FAILURE."}},{"id":"4.04.03a","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Las estaciones de lavado de manos están diseñadas y mantenidas adecuadamente (capacidad de capturar o controlar el agua de enjuague para prevenir contaminación, libres de drenajes obstruidos)?","e":"Las estaciones deben estar libres de drenajes obstruidos, diseñadas y mantenidas adecuadamente (incluyendo contenedores de agua residual) para capturar o controlar el agua de enjuague que podría causar contaminación al producto, empaque, equipo y áreas de cultivo."},"en":{"q":"Are the hand wash stations designed and maintained properly (ability to capture or control rinse water to prevent contamination, free of clogged drains)?","e":"Hand wash stations should be free of clogged drains, designed and maintained properly (including waste water containers) to capture or control rinse water that could contaminate product, packaging, equipment and growing areas."}},{"id":"4.04.03b","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Las estaciones de lavado de manos son claramente visibles (ej. situadas fuera de las instalaciones sanitarias) y fácilmente accesibles para los trabajadores?","e":"Las estaciones de lavado de manos deben ser claramente visibles (situadas fuera de las instalaciones sanitarias) para verificar las actividades de lavado de manos, y fácilmente accesibles para los trabajadores."},"en":{"q":"Are hand wash stations clearly visible (e.g., situated outside the toilet facility) and easily accessible to workers?","e":"Hand wash stations should be clearly visible (situated outside the toilet facility) to verify hand washing activities, and easily accessible to workers."}},{"id":"4.04.03c","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Las estaciones de lavado de manos están adecuadamente abastecidas con jabón sin fragancia y toallas de papel?","e":"Todas las instalaciones de lavado de manos deben estar adecuadamente abastecidas con jabón líquido sin perfume/sin fragancia, neutro o antiséptico. Deben usarse toallas de papel desechables y las unidades deben estar adecuadamente ubicadas. Debe haber existencia adecuada de jabón y toallas de papel."},"en":{"q":"Are hand wash stations adequately stocked with unscented soap and paper towels?","e":"All hand washing facilities should be properly stocked with liquid unscented/non-perfumed, neutral or antiseptic soap. Single use paper towels should be used with units properly located. Adequate stock of soap and paper towels."}},{"id":"4.04.03d","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿En caso de que se agoten los materiales de los baños (agua, jabón, papel de baño, toallas de papel), hay suministros extra disponibles para que los baños puedan reabastecerse rápidamente?","e":"Deben existir existencias adicionales de agua fresca, jabón, papel de baño y toallas de papel fácilmente disponibles en caso de que se necesite reabastecer mientras se cosecha activamente."},"en":{"q":"In the event of running out of toilet materials (water, soap, toilet tissue, hand paper towels), are there extra supplies readily available for quick restocking?","e":"Extra stock of fresh water, soap, toilet paper and paper towels should be readily available in the event that replenishment is needed while harvesting is occurring."}},{"id":"4.04.04","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":15,"af":false,"inf":false,"es":{"q":"¿Existen resultados de pruebas de Coliformes Totales (CT) y E. coli genérico realizadas al agua usada para lavado de manos a la frecuencia requerida y/o esperada?","e":"Los resultados deben registrarse incluyendo: organismo(s) probado(s), metodología, laboratorio, detalles de los puntos de muestreo, fecha y resultados. Las pruebas de CT y E. coli genérico deben realizarse rutinariamente. Todas las fuentes de agua usadas para lavado de manos durante la temporada deben probarse. Se debe recoger 1 muestra por fuente de agua antes del uso y luego al menos cada 3 meses, idealmente mensualmente."},"en":{"q":"Are there results for total coliforms (TC) and generic E. coli tests conducted on the water used for hand washing at the required and/or expected frequency?","e":"Results should include: organism(s) tested, testing methodology, lab, sampling sites details, date and results. TC and generic E. coli testing should occur routinely. All water sources used for hand washing throughout the season should be tested. One sample per water source prior to use and at least every 3 months, ideally monthly."}},{"id":"4.04.04a","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":10,"af":false,"inf":false,"es":{"q":"¿Existen procedimientos escritos (POEs) que cubran protocolos de muestreo adecuados, incluyendo dónde tomar las muestras y cómo deben identificarse?","e":"Debe existir un procedimiento documentado que detalle cómo se toman las muestras de agua, incluyendo cómo se identifican (nombrando claramente la ubicación, la estación de lavado de manos, la fuente de agua y la fecha, la metodología de prueba y el laboratorio)."},"en":{"q":"Do written procedures (SOPs) exist covering proper sampling protocols including where samples should be taken and how samples should be identified?","e":"Documented procedure detailing how water samples are taken, including how samples are identified (clearly naming location, hand wash station, water source, date, testing methodology and lab)."}},{"id":"4.04.04b","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":10,"af":false,"inf":false,"es":{"q":"¿Existen procedimientos escritos (POEs) que cubran medidas de acción correctiva para resultados de pruebas de agua inadecuados o anormales?","e":"Deben existir POEs cubriendo medidas de acción correctiva no solo para el descubrimiento de resultados inadecuados o anormales, sino también como preparación. Los procedimientos deben incluir detalles de investigación, análisis de causa raíz, corrección, acciones correctivas y preventivas."},"en":{"q":"Do written procedures (SOPs) exist covering corrective action measures for unsuitable or abnormal water testing results?","e":"SOPs covering corrective action measures for unsuitable or abnormal water test results, as well as preparation. Procedures should include investigative details, root cause analysis, correction and corrective/preventive actions."}},{"id":"4.04.04c","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":15,"af":false,"inf":false,"es":{"q":"Si se han detectado resultados inadecuados o anormales, ¿se han realizado medidas correctivas documentadas?","e":"Para Coliformes Totales y E. coli genérico, los resultados deben ser negativos o por debajo del límite de detección (MPN o UFC/100mL). Donde se hayan excedido los umbrales, deben existir acciones correctivas registradas, incluyendo investigaciones y repruebas de agua."},"en":{"q":"If unsuitable or abnormal results have been detected, have documented corrective measures been performed?","e":"For total coliforms and generic E. coli, results should be negative or below detection limit (MPN or CFU/100mL). Where thresholds exceeded, recorded corrective actions including investigations and water retests."}},{"id":"4.04.05","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":15,"af":false,"inf":false,"es":{"q":"¿Los trabajadores se lavan y sanitizan las manos antes de comenzar a trabajar cada día, después de usar el baño, después de descansos, antes de ponerse guantes y cuando las manos puedan estar contaminadas?","e":"El cumplimiento de los trabajadores con los procedimientos de lavado y sanitización de manos debe evaluarse. Los trabajadores deben observarse lavándose las manos antes de comenzar a trabajar, después de descansos, después de usar los baños, antes de ponerse guantes, y cuando las manos puedan haberse contaminado."},"en":{"q":"Are workers washing and sanitizing their hands before starting work, after using the restroom, after breaks, before putting on gloves and whenever hands may be contaminated?","e":"Worker conformance to hand washing and sanitizing procedures should be assessed. Workers should be observed washing hands prior to beginning work, after breaks, after using toilets, before putting on gloves, and whenever hands may have become contaminated."}},{"id":"4.04.06","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Las estaciones de sanitización secundaria de manos (ej. soluciones de inmersión, geles o estaciones de spray) son adecuadas en número y ubicación, y se mantienen adecuadamente?","e":"La sanitización secundaria de manos es requerida para artículos que puedan ser 'listos para consumo' (ej. hierbas, tomates, flores comestibles, etc.). Las estaciones deben estar sin perfume, con 60-95% etanol o isopropanol y ubicadas convenientemente. La sanitización secundaria no reemplaza el lavado de manos."},"en":{"q":"Are secondary hand sanitation stations (e.g., hand dips, gels or spray stations) adequate in number and location, and are the stations maintained properly?","e":"Secondary hand sanitation required for potentially 'ready-to-eat' items. Stations should be unscented, have 60-95% ethanol or isopropanol and be conveniently located. Secondary hand sanitation does not replace hand washing requirements."}},{"id":"4.04.07","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":10,"af":false,"inf":false,"es":{"q":"¿Los trabajadores que trabajan directa o indirectamente con alimentos no presentan evidencia de forúnculos, llagas, heridas abiertas y no exhiben signos de enfermedad transmitida por alimentos?","e":"Los trabajadores con forúnculos expuestos, llagas, heridas infectadas, enfermedad transmitida por alimentos u otra fuente de contaminación microbiana anormal no deben tener permitido trabajar en contacto con el producto, empaque o superficies de contacto con alimentos."},"en":{"q":"Are workers working directly or indirectly with food without evidence of boils, sores, open wounds and not exhibiting signs of foodborne illness?","e":"Workers with exposed boils, sores, infected wounds, foodborne illness or other source of abnormal microbial contamination should not be allowed to work in contact with product, packaging or food contact surfaces."}},{"id":"4.04.08","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Los trabajadores no se observan usando relojes, joyería (solo anillo de boda liso permitido), aretes de presión, pestañas postizas, uñas postizas, etc.?","e":"Los trabajadores no deben usar joyería (incluyendo aretes, expansores de oreja, collares, pulseras, anillos con piedras, aretes en nariz/labio/ceja, relojes) en el área de cosecha. Solo los anillos de boda lisos son la excepción. Otros artículos extraños: aretes de presión, uñas postizas, barniz de uñas, pestañas postizas, extensiones de pestañas y gafetes."},"en":{"q":"Are workers not observed wearing watches, jewelry (plain band permitted), studs, false eyelashes, false fingernails, etc.?","e":"Workers should not wear jewelry (earrings, ear gauges, necklaces, bracelets, rings with stones, nose/lip/eyebrow studs, watches). Plain wedding bands only exception. Other foreign items: studs, false fingernails, nail polish, false eyelashes, extensions and badges."}},{"id":"4.04.09","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Los artículos personales de los trabajadores se almacenan de manera que no representen un riesgo potencial de inocuidad para el producto, área de cultivo, equipo o materiales?","e":"Los trabajadores deben tener un área designada para almacenar artículos personales. Las áreas para artículos personales deben estar suficientemente alejadas de las áreas de cultivo y almacenamiento para prevenir contaminación y evitar riesgos de defensa alimentaria."},"en":{"q":"Are worker personal items being stored in such a way that they are not a potential food safety risk to product, growing area, equipment or materials?","e":"Workers should have a designated area for storing personal items. Areas should be far enough from growing and storage areas to prevent contamination and avoid food defense risks."}},{"id":"4.04.10","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Fumar, comer, mascar y beber se limita a áreas designadas, y escupir está prohibido en todas las áreas?","e":"Fumar, mascar tabaco, mascar chicle, beber y comer está permitido en áreas designadas alejadas de las áreas de cultivo y almacenamiento. Escupir debe prohibirse en todas las áreas. No debe permitirse fumar en las áreas de comer y beber."},"en":{"q":"Is smoking, eating, chewing and drinking confined to designated areas, and spitting prohibited in all areas?","e":"Smoking, chewing tobacco, chewing gum, drinking and eating is permitted in designated areas away from growing and storage areas. Spitting prohibited in all areas. Smoking not permitted in eating/drinking areas."}},{"id":"4.04.11","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Donde se requiere, los trabajadores usan sujetadores de cabello efectivos que contengan todo el cabello?","e":"Si la operación requiere el uso de sujetadores de cabello, los trabajadores de cosecha deben usar sujetadores de cabello apropiados que contengan todo el cabello. Las gorras de béisbol y otras cubiertas para la cabeza se permiten en el área de cosecha solo si están limpias y se usan con una red para cabello claramente visible."},"en":{"q":"Where required, are workers wearing effective hair restraints that contain all hair?","e":"If operation requires hair restraints, harvest workers should wear appropriate hair restraints containing all hair. Baseball caps and head coverings allowed only if clean and worn with clearly visible hair net."}},{"id":"4.04.12","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":3,"af":false,"inf":false,"es":{"q":"¿Se eliminan todos los artículos de los bolsillos superiores del uniforme y no se usan artículos sin asegurar (ej. bolígrafos, anteojos en la cabeza, dispositivos Bluetooth, etc.)?","e":"No deben guardarse artículos en los bolsillos superiores de los trabajadores. Los artículos en bolsillos y de otro modo sin asegurar tienen el potencial de caer al producto."},"en":{"q":"Are all items removed from garment top pockets, and unsecured items are not worn (e.g., pens, glasses on top of head, Bluetooth devices, etc.)?","e":"There should be no items stored in workers' top pockets. Items in pockets and unsecured have the potential to fall into the product."}},{"id":"4.04.13","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Todos los trabajadores usan prendas protectoras exteriores adecuadas para la operación (ej. ropa limpia apropiada, batas, delantales, mangas y guantes sin látex)?","e":"La política de prendas exteriores debe considerar el potencial de contaminación cruzada, requisitos del cliente, riesgo de producción y tipo de producto. Incluye: batas, delantales, mangas, guantes, botas donde aplique. Los trabajadores no deben usar ropa personal con lentejuelas, pompones, peluche, etc. No hay tops sin mangas sin una prenda exterior encima."},"en":{"q":"Are all workers wearing protective outer garments suitable for the operation (e.g., appropriate clean clothes, smocks, aprons, sleeves and non-latex gloves)?","e":"Outer garment policy should consider potential for cross contamination, customer requirements, production risk, product type. Outer garments include: smocks, aprons, sleeves, gloves, boots where applicable. Workers should not wear personal clothes with sequins, pom-poms, fur, etc."}},{"id":"4.04.14","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Los trabajadores se quitan las prendas protectoras exteriores (batas, delantales, mangas y guantes) durante los descansos, antes de usar los baños y al salir al final de su turno?","e":"Cuando se usan, las prendas protectoras (delantales, batas, mangas y guantes) deben quitarse cuando los trabajadores salen del área de trabajo (al ir al baño, áreas de descanso, etc.). Los trabajadores no pueden fumar, comer o usar el baño mientras usan estas prendas."},"en":{"q":"Do workers remove protective outer garments when on break, before using the toilets and when going home at end of shift?","e":"Protective clothing (aprons, smocks, sleeves and gloves) should be removed when workers leave the work area (toilet, break areas, etc.). Workers cannot smoke, eat or use the restroom while wearing these garments."}},{"id":"4.04.14a","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un área designada para que los trabajadores dejen las prendas protectoras exteriores durante los descansos y antes de usar el baño?","e":"Debe haber un área designada para que los trabajadores dejen la ropa protectora (delantales, batas, mangas y guantes) cuando se usan. Los trabajadores deben observarse usando el área designada cuando salen del área de trabajo."},"en":{"q":"Is there a designated area for workers to leave protective outer garments when on break and before using the toilet?","e":"There should be a designated area for workers to leave protective clothing when worn. Workers are observed using the designated area when they leave the work area (toilet facility, break areas, etc.)."}},{"id":"4.04.15","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":10,"af":false,"inf":false,"es":{"q":"¿El agua potable fresca en contenedores limpios está fácilmente accesible para los trabajadores?","e":"El agua debe estar suficientemente fresca y en cantidades suficientes, teniendo en cuenta la temperatura del aire, la humedad y la naturaleza del trabajo. Debe cumplir con los estándares de calidad para agua potable. Si se usan contenedores, deben mantenerse en condiciones limpias, libres de residuos y contaminación."},"en":{"q":"Is fresh potable drinking water in clean containers readily accessible to workers?","e":"Water should be suitably cool and in sufficient amounts considering air temperature, humidity and nature of work. Should meet drinking water quality standards. If water containers used, they should be maintained clean, free from residues and contamination."}},{"id":"4.04.15a","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Se proporcionan vasos desechables (a menos que se use fuente de agua) y están disponibles cerca del agua para beber?","e":"Deben proporcionarse vasos desechables para evitar la contaminación cruzada de persona a persona. Donde se usen vasos individuales, deben existir medidas de control para mitigar la contaminación potencial del producto. Los vasos comunales y utensilios compartidos están prohibidos."},"en":{"q":"Are single use cups provided (unless a drinking fountain is used) and made available near the drinking water?","e":"Single use cups should be provided to avoid cross-contamination person to person. Where individual drinking cups used, control measures in place to mitigate potential product contamination. Communal cups and shared utensils prohibited."}},{"id":"4.04.16","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Los botiquines de primeros auxilios están adecuadamente abastecidos y fácilmente disponibles para los trabajadores?","e":"Los botiquines deben ser apropiados para el lugar de trabajo y las lesiones más probables, almacenados en un área de fácil acceso para emergencias. Los materiales con fecha de caducidad deben estar dentro de las fechas. Los guantes deben usarse sobre todos los vendajes en las manos."},"en":{"q":"Are first aid kits adequately stocked and readily available to workers?","e":"First aid kits appropriate for the workplace and most likely injuries, stored in area readily available for emergency access. Date-coded materials within expiration dates. Gloves should be worn over all band aids on hands."}},{"id":"4.04.17","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":15,"af":true,"inf":false,"es":{"q":"¿Todos los productos que entran en contacto con sangre y/u otros fluidos corporales son destruidos? CUALQUIER DESCUENTO RESULTA EN FALLA AUTOMÁTICA.","e":"Cualquier producto que entre en contacto con sangre y/u otros fluidos corporales debe ser destruido. Si esto ocurre durante el tiempo de inspección, el auditor debe presenciar que el producto es destruido. CUALQUIER DESCUENTO RESULTA EN FALLA AUTOMÁTICA."},"en":{"q":"Are all commodities that come in contact with blood and/or other bodily fluids destroyed? ANY DOWN SCORE RESULTS IN AUTOMATIC FAILURE.","e":"Any commodity that comes into contact with blood and/or other bodily fluids must be destroyed. If this occurs during inspection, auditor must witness that product is destroyed. ANY DOWN SCORE RESULTS IN AUTOMATIC FAILURE."}},{"id":"4.04.18","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Los receptáculos de basura son adecuados y están colocados en ubicaciones apropiadas?","e":"Deben existir medidas adecuadas para la disposición de basura de manera que los derrames estén contenidos y las áreas de cultivo y almacenamiento no estén contaminadas. Los contenedores deben estar disponibles y colocados en ubicaciones apropiadas para la disposición de desechos (ej. cerca de estaciones de lavado de manos)."},"en":{"q":"Are trash receptacles adequate and placed in suitable locations?","e":"Adequate measures for trash disposal so spills are contained and growing/storage areas not contaminated. Containers should be available and placed in suitable locations for disposal of waste (e.g., near hand wash stations)."}},{"id":"4.04.19","sec":"4.04","sEs":"Higiene de trabajadores de cosecha","sEn":"Harvest Worker Hygiene","pts":5,"af":false,"inf":false,"es":{"q":"¿Se controlan los posibles problemas de materiales extraños (ej. metal, vidrio, plástico)?","e":"No debe haber problemas de materiales extraños que sean riesgos potenciales para el producto. Ejemplos: botellas de vidrio, luces sin protección en equipos, grapas en cajones de madera, usar cuchillas 'partibles' en lugar de cuchillas de una sola pieza, problemas de plástico quebradizo en contenedores reutilizables."},"en":{"q":"Are any potential foreign material issues (e.g., metal, glass, plastic) controlled?","e":"No foreign material issues that could be potential risks to product. Examples: glass bottles, unprotected equipment lights, staples on wooden crates, using 'snappable' blades instead of one-piece blades, brittle plastic issues on reusable totes."}},{"id":"4.05.01","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":15,"af":false,"inf":false,"es":{"q":"¿No hay evidencia de presencia de animales y/o actividad animal (salvajes o domésticos) en el área de cosecha? Si Cumplimiento Total, ir a 4.05.02.","e":"Los animales pueden representar contaminación potencial al área de cosecha, al cultivo, al equipo, etc. Evidencia de presencia animal incluye: huellas, materia fecal, plumas, etc."},"en":{"q":"Is there no evidence of animal presence and/or animal activity (wild or domestic) in the harvest area? If Total Compliance, go to 4.05.02.","e":"Animals can represent potential contamination to the harvesting area, crop, equipment, etc. Evidence of animal presence includes tracks, fecal matter, feathers, etc."}},{"id":"4.05.01a","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":15,"af":true,"inf":false,"es":{"q":"¿No hay evidencia de materia fecal de animales en el área de cosecha? FALLA AUTOMÁTICA si se detecta.","e":"La materia fecal es un contaminante potencial para el producto cultivado. El producto que haya tenido contacto directo con materia fecal no debe cosecharse. Debe implementarse una 'zona de no cosecha' de aproximadamente 5 pies (1.5m) de radio. Cualquier evidencia de materia fecal humana en el área de cosecha es falla automática. FALLA AUTOMÁTICA."},"en":{"q":"Is there no evidence of animal fecal matter in the harvest area? AUTOMATIC FAILURE if detected.","e":"Fecal matter is a potential contaminant. Produce with direct contact with fecal matter is not to be harvested. A 'no harvest zone' of approximately 5ft (1.5m) radius should be implemented. Any evidence of human fecal matter is automatic failure. AUTOMATIC FAILURE."}},{"id":"4.05.02","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":15,"af":true,"inf":false,"es":{"q":"¿No hay evidencia de contaminación fecal humana en el área de cosecha? CUALQUIER DESCUENTO RESULTA EN FALLA AUTOMÁTICA.","e":"No debe haber evidencia de contaminación fecal humana en el área de cosecha, el área que se está cosechando, el área de empaque, el área de equipo o cualquier otra área que pueda causar un problema de contaminación. CUALQUIER DESCUENTO RESULTA EN FALLA AUTOMÁTICA."},"en":{"q":"Is there no evidence of human fecal contamination in the harvest area? ANY DOWN SCORE RESULTS IN AUTOMATIC FAILURE.","e":"There should be no evidence of human fecal contamination in the harvesting area, area being harvested, packaging area, equipment area, or any other area that would cause contamination. ANY DOWN SCORE RESULTS IN AUTOMATIC FAILURE."}},{"id":"4.05.03","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿No hay evidencia de infantes o niños pequeños en el área de cosecha?","e":"Los infantes y niños pequeños pueden representar contaminación potencial para el área de cultivo, el cultivo, el empaque y no deben estar presentes en las operaciones, incluyendo áreas de almacenamiento de químicos o equipo."},"en":{"q":"Is there no evidence of infants or toddlers in the harvest area?","e":"Infants and toddlers can represent potential contamination to the growing area, crop, packaging and should not be present in operations, including chemical or equipment storage areas."}},{"id":"4.05.04","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":15,"af":false,"inf":false,"es":{"q":"¿Todos los químicos (pesticidas, fertilizantes, sanitizantes, detergentes, lubricantes, etc.) están almacenados de forma segura y están etiquetados correctamente?","e":"Los químicos deben almacenarse en un área bien ventilada, designada (con letrero), exclusiva y segura (con llave), alejada de alimentos y materiales de empaque. El acceso debe restringirse al personal capacitado. Controles de derrames para contenedores abiertos en uso. Todos los contenedores deben estar fuera del suelo con etiquetas legibles, incluyendo los transvazados."},"en":{"q":"Are all chemicals (pesticides, fertilizers, sanitizers, detergents, lubricants, etc.) stored securely, safely and are they labeled correctly?","e":"Chemicals must be stored in a well-ventilated, designated, secure (locked) area away from food and packaging. Access restricted to trained personnel. Spill controls for opened in-use containers. All containers off floor with legible labels, including decanted chemicals."}},{"id":"4.05.05","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":3,"af":false,"inf":false,"es":{"q":"¿Se encuentran en archivo copias de todas las Hojas de Datos de Seguridad (SDS) y son completamente accesibles en todo momento con índices claros?","e":"Las SDS actuales deben estar disponibles para los químicos peligrosos. Las SDS pueden mantenerse en archivo, almacenadas en memoria USB, CD o computadora. Los químicos utilizados deben cumplir con los requisitos locales y nacionales."},"en":{"q":"Are copies of all Safety Data Sheets on file and fully accessible at all times with clear indexes?","e":"Current SDS sheets should be available for hazardous chemicals. SDS may be kept on file, stored on memory stick, CD or computer. Chemicals used should meet local and national requirements."}},{"id":"4.05.06","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿Los químicos de 'grado alimenticio' y 'no grado alimenticio' se usan adecuadamente, de acuerdo con la etiqueta y no se mezclan?","e":"Todos los químicos aplicados deben estar aprobados por la autoridad competente y usarse de acuerdo con las instrucciones de la etiqueta. Solo deben usarse lubricantes de grado alimenticio cerca del producto y materiales de empaque. Los materiales de 'grado alimenticio' y 'no grado alimenticio' deben almacenarse en áreas designadas separadas y etiquetarse adecuadamente."},"en":{"q":"Are 'food grade' and 'non-food grade' chemicals used appropriately, according to the label and not commingled?","e":"All chemicals applied should be approved for designated use and used according to label instructions. Only food grade lubricants near product and packaging. 'Food grade' and 'non-food grade' materials stored in separate designated areas and adequately labeled."}},{"id":"4.05.07","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿La operación tiene un programa de mantenimiento preventivo que incluya un cronograma y registros de finalización?","e":"Debe existir una lista de tareas de mantenimiento preventivo con frecuencias que incluya mantenimiento rutinario, periódico y anual. Un programa de mantenimiento preventivo puede ayudar a prevenir fallas en equipos de cosecha, equipo de aire comprimido, equipo de tratamiento de agua, etc. que pueden resultar en contaminación del producto."},"en":{"q":"Does the operation have a preventative maintenance program that includes a schedule and completion records?","e":"A list of preventive maintenance tasks with frequencies including routine, periodic and annual tasks. Program helps prevent failure of harvesting equipment, compressed air equipment, water treatment equipment, etc. that can result in product contamination."}},{"id":"4.05.08","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿Existen registros de trabajos de mantenimiento y reparaciones y se firman cuando se completa el trabajo?","e":"Un registro de mantenimiento para trabajos de reparación no programados es necesario para rastrear equipos que funcionan incorrectamente, reparaciones y problemas similares no cubiertos por el programa de mantenimiento preventivo. Las actividades de reparación también tienen el potencial de crear peligros no deseados si no se realizan adecuadamente."},"en":{"q":"Are there logs of maintenance work and repairs and are they signed off when work is completed?","e":"Log of maintenance for unscheduled repair work and request orders necessary to track improperly working equipment, repairs and issues not covered under preventive maintenance. Repair activities also have potential to create unintended hazards if not properly conducted."}},{"id":"4.05.09","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe un cronograma de limpieza escrito (Programa Maestro de Saneamiento) que muestre qué y dónde se debe limpiar y con qué frecuencia?","e":"Debe existir un programa maestro de saneamiento que cubra todo el equipo de cosecha, áreas de almacenamiento, áreas de descanso, baños, transporte y áreas de desechos. Debe incluir equipos de cosecha, herramientas, maquinaria, contenedores reutilizables y equipo de transporte. El programa debe incluir una lista detallada de áreas y equipos a limpiar, así como la frecuencia."},"en":{"q":"Is there a written cleaning schedule (Master Sanitation Schedule) showing what and where is to be cleaned and how often?","e":"Master sanitation program covering all harvest equipment, storage areas, break areas, restrooms, transportation and waste areas. Should include harvest equipment, tools, machinery, reusable containers and transportation equipment. Detailed list of areas and equipment to clean with frequency."}},{"id":"4.05.10","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":15,"af":false,"inf":false,"es":{"q":"¿Existen registros de pruebas microbiológicas para el agua utilizada para el contacto postharvest del producto (ej. lavado, rehidratación) y superficies de contacto con el producto (ej. limpieza de mesas de clasificación/empaque y herramientas de cosecha) mostrando que no hay Coliformes Totales ni E. coli genérico detectables en el agua?","e":"Los resultados deben registrarse, incluyendo organismo(s) probado(s), metodología, laboratorio, detalles de los puntos de muestreo, fecha y resultados. Todas las fuentes de agua usadas para el contacto postharvest con la porción comestible del cultivo deben probarse rutinariamente. Para Coliformes Totales y E. coli genérico, los resultados deben ser negativos o por debajo del límite de detección."},"en":{"q":"Are there records of microbial testing for water used for postharvest product contact (e.g., washing, rehydrating) and product contact surfaces showing no detectable total coliforms and generic E. coli?","e":"Results should include organism(s) tested, methodology, lab, sampling sites, date and results. All water sources for postharvest contact with edible portion tested routinely. For total coliforms and generic E. coli, results should be negative or below detection limit."}},{"id":"4.05.10a","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿Existen procedimientos escritos (POEs) que cubran medidas de acción correctiva para resultados de pruebas de agua inadecuados o anormales?","e":"Deben existir POEs cubriendo medidas de acción correctiva no solo para el descubrimiento de resultados inadecuados o anormales, sino también como preparación. Los procedimientos deben incluir detalles de investigación, análisis de causa raíz, corrección y acciones correctivas y preventivas."},"en":{"q":"Do written procedures (SOPs) exist covering corrective action measures for unsuitable or abnormal water testing results?","e":"SOPs should cover corrective action measures for discovery of unsuitable or abnormal water test results, and preparation. Procedures should include investigative details, root cause analysis, correction and corrective/preventive actions."}},{"id":"4.05.11","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":15,"af":false,"inf":false,"es":{"q":"Si se han detectado resultados inadecuados o anormales, ¿se han realizado medidas correctivas documentadas?","e":"Para Coliformes Totales y E. coli genérico, los resultados deben ser negativos o por debajo del límite de detección. Donde se hayan excedido los umbrales, deben existir acciones correctivas registradas, incluyendo investigaciones, repruebas de agua, y si se requiere, pruebas del cultivo (E. coli O157:H7 y Salmonella - tolerancia cero)."},"en":{"q":"If unsuitable or abnormal results have been detected, have documented corrective measures been performed?","e":"For total coliforms and generic E. coli, results should be negative or below detection limit. Where thresholds exceeded, recorded corrective actions including investigations, water retests, and if required, crop testing (E. coli O157:H7 and Salmonella - zero tolerance)."}},{"id":"4.05.13","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":15,"af":true,"inf":false,"es":{"q":"¿El cultivo, el producto cosechado, los ingredientes (incluyendo agua), el empaque de contacto con alimentos y las superficies de contacto con alimentos están dentro de tolerancias aceptables para deterioro y sin evidencia de adulteración? FALLA AUTOMÁTICA si no se cumple.","e":"El cultivo, producto cosechado, ingredientes, empaque de contacto y superficies deben estar libres de deterioro, adulteración y/o contaminación grave. La adulteración incluiría cualquier contaminación física, química o biológica incluyendo sangre y fluidos corporales. Esta pregunta está diseñada para permitir al auditor detener una auditoría cuando se encuentren problemas graves de contaminación. FALLA AUTOMÁTICA."},"en":{"q":"Is the crop, harvested product, ingredients (including water), food contact packaging and food contact surfaces within accepted tolerances for spoilage and without evidence of adulteration? AUTOMATIC FAILURE if not met.","e":"Crop, harvested product, ingredients, food contact packaging and surfaces should be free from spoilage, adulteration and/or gross contamination. Spoilage and adulteration includes any physical, chemical or biological contamination including blood/bodily fluids. AUTOMATIC FAILURE."}},{"id":"4.05.16a","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿El diseño y la condición de las herramientas de cosecha (ej. superficies lisas, costuras de soldadura lisas, materiales no tóxicos, sin madera, sin tela) facilita una limpieza y mantenimiento efectivos?","e":"Para prevenir problemas de contaminación, las herramientas de cosecha (ej. cuchillos, anillos de descorché) deben estar construidas de materiales fáciles de limpiar. Las herramientas deben estar libres de fragmentos y con costuras lisas para que no puedan descascararse u oxidarse."},"en":{"q":"Does the design and condition of harvest tools (e.g., smooth surfaces, smooth weld seams, nontoxic materials, no wood, no fabric) facilitate effective cleaning and maintenance?","e":"Harvest tools (knives, coring rings, etc.) should be constructed of easy-to-clean materials. Tools should be shard free and smooth seamed so they do not have the ability to flake or oxidize."}},{"id":"4.05.16b","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":5,"af":false,"inf":false,"es":{"q":"¿Las herramientas de cosecha están libres de exposición al suelo y/o cualquier contaminación por manejo?","e":"Las herramientas de cosecha (cuchillos, tijeras, anillos de descorché, fundas, etc.) deben estar libres de exposición al suelo y/o cualquier contaminación por manejo."},"en":{"q":"Are harvest tools free from exposure to the ground and/or any handling contamination?","e":"Harvest tools (knives, clippers, scissors, coring rings, holsters, etc.) should be free from exposure to the ground and/or any handling contamination."}},{"id":"4.05.16c","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":5,"af":false,"inf":false,"es":{"q":"¿Existe un programa de control, almacenamiento y responsabilidad de herramientas para cuchillos y herramientas de corte similares usadas en el área de cosecha cuando no están en uso?","e":"Debe existir un programa de responsabilidad, almacenamiento y control de herramientas para cuchillos y herramientas de corte similares para identificar la posible contaminación del producto. La responsabilidad de las herramientas incluye inspección de las superficies de corte para desgaste y deterioro, así como un inventario de herramientas al inicio y al final de cada turno. Las fundas de cuchillo deben ser no porosas (no de cuero)."},"en":{"q":"Is there a tool accountability, storage and control program for knives and similar cutting hand tools used in the harvest area when not in use?","e":"Accountability, storage and control program for knives and similar cutting tools to prevent potential product contamination. Should include inspection of cutting surfaces for wear/tear and tool inventory at start and end of each shift. Non-porous knife scabbards required (leather scabbards not acceptable)."}},{"id":"4.05.16d","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":5,"af":false,"inf":false,"es":{"q":"¿Existen procedimientos escritos de limpieza y saneamiento (POES de Saneamiento) para las herramientas de cosecha que incluyan la frecuencia de limpieza y saneamiento, los procedimientos usados y los detalles del uso de químicos?","e":"Las herramientas de cosecha deben limpiarse y sanitizarse regularmente, basado en POES escritos de Saneamiento. El programa debe indicar la frecuencia, detallar qué, quién, dónde, cómo (incluyendo fuente de agua) y cuándo, incluyendo detalles químicos (nombre, dilución/concentración) y procedimientos de verificación de limpieza."},"en":{"q":"Are there readily available written cleaning and sanitation procedures (SSOPs) for harvest tools including frequency, procedures used and chemical use details?","e":"Harvest tools should be cleaned and sanitized on a regularly scheduled basis based on written SSOPs. Program should state frequency, detail what, who, where, how (including water source) and when, including chemical details and cleaning verification procedures."}},{"id":"4.05.16e","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿Existen registros de limpieza y saneamiento en archivo para las herramientas de cosecha que muestren qué se hizo, cuándo, dónde, por quién, quién verificó, la fuente de agua usada y que detallen las pruebas de concentración de la solución antimicrobiana usada para sanitizar superficies?","e":"Los registros de saneamiento deben incluir: fecha/hora, lista de áreas/equipos limpiados y sanitizados, dónde se limpió, por qué se limpió, fuente de agua, prueba de concentración del sanitizante, la persona responsable que firmó por cada tarea completada, quién verificó la efectividad de la limpieza y cualquier desviación de los POES."},"en":{"q":"Are cleaning and sanitation logs on file for harvest tools showing what was done, when, where, by who, who verified, water source used, and detailing concentration testing of anti-microbial solution?","e":"Sanitation logs should include: date/time, areas/equipment cleaned and sanitized, where cleaned, why cleaned, water source, sanitizer concentration test, person who signed off, who verified cleaning effectiveness, and any deviations from SSOPs."}},{"id":"4.05.16f","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":5,"af":false,"inf":false,"es":{"q":"¿Las soluciones de inmersión de herramientas de cosecha se mantienen adecuadamente en términos de concentración de la solución antimicrobiana y se mantienen registros de las verificaciones de la solución? EL AUDITOR DEBE SOLICITAR UNA PRUEBA EN EL MOMENTO DE LA AUDITORÍA.","e":"Deben existir registros que muestren que las soluciones de inmersión de las herramientas (ej. inmersiones de cuchillos) se mantienen regularmente. La concentración de los sanitizantes debe verificarse regularmente (ej. cada hora) y registrarse. Todas las soluciones/tiras de prueba deben estar dentro del código de fecha, apropiadas para las concentraciones usadas y almacenadas correctamente. LOS AUDITORES DEBEN SOLICITAR UNA PRUEBA EN EL MOMENTO DE LA AUDITORÍA."},"en":{"q":"Are harvesting tool dips being maintained properly in terms of anti-microbial solution strength and are records maintained? AUDITORS SHOULD REQUIRE A TEST AT TIME OF AUDIT.","e":"Records should show tool dip solutions (knife dips) are maintained regularly. Sanitizer strength checked regularly (e.g., hourly) and recorded. Test solutions/strips within date code, appropriate for concentrations used and correctly stored. AUDITORS MUST REQUIRE A TEST AT TIME OF AUDIT."}},{"id":"4.05.17a","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":15,"af":false,"inf":false,"es":{"q":"¿Las superficies de maquinaria en contacto con alimentos están libres de pintura descascarada, corrosión, óxido y otros materiales antihigiénicos (ej. cinta, hilo, cartón, etc.)?","e":"Las superficies de maquinaria en contacto con alimentos no deben tener pintura descascarada, corrosión, óxido y/o materiales antihigiénicos, ya que pueden representar peligros de materiales extraños y/o microbiológicos. Las superficies de contacto con alimentos deben estar hechas de materiales no tóxicos y no porosos, mantenidas en buenas condiciones."},"en":{"q":"Are food contact machinery surfaces free of flaking paint, corrosion, rust and other unhygienic materials (e.g., tape, string, cardboard, etc.)?","e":"Food contact surfaces on machinery should be free of flaking paint, corrosion, rust and/or unhygienic materials, as they can pose foreign material and/or microbiological hazards. Surfaces should be made of non-toxic, non-porous materials and maintained in good condition."}},{"id":"4.05.17b","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":15,"af":false,"inf":false,"es":{"q":"¿Las superficies de maquinaria en contacto con alimentos están limpias?","e":"Las superficies de maquinaria en contacto con alimentos no higiénicas pueden llevar directamente a la contaminación del producto. El exceso de restos de alimentos, biofilms, polvo excesivo, etc., debe limpiarse del equipo."},"en":{"q":"Are food contact machinery surfaces clean?","e":"Unsanitary food contact surfaces can directly lead to product contamination. Food debris, biofilms, excessive dust, etc., should be cleaned off equipment."}},{"id":"4.05.17c","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿Las superficies de maquinaria que no son de contacto con alimentos están libres de pintura descascarada, corrosión, óxido y otros materiales antihigiénicos?","e":"La pintura descascarada, corrosión, óxido y/o materiales antihigiénicos no deben estar presentes en ninguna superficie. Donde sea posible, el marco del equipo no debe estar penetrado por tornillos. Las reparaciones temporales no deben representar un riesgo de inocuidad."},"en":{"q":"Are non-food contact machinery surfaces free of flaking paint, corrosion, rust and other unhygienic materials?","e":"Flaking paint, corrosion, rust and/or unhygienic materials should not be present on any non-food contact surfaces. Where possible, equipment framework not penetrated by bolts or studs. Temporary repairs should not pose a food safety risk."}},{"id":"4.05.17d","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿Las superficies de maquinaria que no son de contacto con alimentos están limpias?","e":"Las superficies no higiénicas que no son de contacto con alimentos pueden llevar indirectamente a la contaminación del producto. El exceso de restos de alimentos, biofilms y polvo deben limpiarse del equipo."},"en":{"q":"Are non-food contact machinery surfaces clean?","e":"Unsanitary non-food contact surfaces can indirectly lead to product contamination. Food debris, biofilms, excessive dust, etc., should be cleaned off equipment."}},{"id":"4.05.17e","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿El diseño y condición de la maquinaria (ej. superficies lisas, costuras de soldadura lisas, materiales no tóxicos, sin madera) facilita una limpieza, saneamiento y mantenimiento efectivos?","e":"La maquinaria debe estar hecha de materiales apropiados que puedan limpiarse y mantenerse fácilmente, que no sean porosos o tóxicos y que puedan resistir el proceso de limpieza. El equipo debe estar diseñado para permitir acceso y limpieza fácil, con no hay áreas difíciles de alcanzar. Las costuras de soldadura deben ser lisas."},"en":{"q":"Does the design and condition of the machinery facilitate effective cleaning, sanitation and maintenance?","e":"Machinery should be made of appropriate materials that can be easily cleaned and maintained, not porous or toxic and able to withstand cleaning. Equipment designed for access and easy cleaning with no hard-to-reach areas. Welds should be smooth."}},{"id":"4.05.17i","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":5,"af":false,"inf":false,"es":{"q":"¿Existen procedimientos escritos de limpieza y saneamiento (POES de Saneamiento) para la maquinaria de cosecha que incluyan la frecuencia de limpieza y saneamiento, los procedimientos usados y los detalles del uso de químicos?","e":"La maquinaria de cosecha debe limpiarse y sanitizarse regularmente, basado en POES escritos de Saneamiento. El programa debe indicar la frecuencia, detallar qué, quién, cómo (incluyendo fuente de agua) y cuándo, incluyendo dónde se realiza la limpieza, detalles químicos y procedimientos de verificación. La frecuencia debe reflejar el tipo de maquinaria, el tipo de práctica de cosecha y el riesgo asociado con el cultivo."},"en":{"q":"Are there readily available written cleaning and sanitation procedures (SSOPs) for harvest machinery including frequency, procedures used and chemical use details?","e":"Harvest machinery should be cleaned and sanitized on regularly scheduled basis based on written SSOPs. Program should state frequency, detail what, who, how (including water source) and when, including where cleaning takes place, chemical details and cleaning verification procedures."}},{"id":"4.05.17j","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":10,"af":false,"inf":false,"es":{"q":"¿Existen registros de limpieza y saneamiento en archivo para la maquinaria de cosecha que muestren qué se hizo, cuándo, dónde, por quién, quién verificó, la fuente de agua usada y que detallen las pruebas de concentración de la solución antimicrobiana?","e":"Los registros de saneamiento deben incluir: fecha/hora, lista de áreas/equipos limpiados y sanitizados, dónde se limpió, por qué se limpió, fuente de agua, prueba de concentración del sanitizante, la persona responsable que firmó, quién verificó la efectividad de la limpieza y cualquier desviación de los POES."},"en":{"q":"Are cleaning and sanitation logs on file for harvest machinery showing what was done, when, where, by who, who verified, water source used, and concentration testing details?","e":"Sanitation logs should include: date/time, areas/equipment cleaned and sanitized, where cleaned, why cleaned, water source, sanitizer concentration tests, person who signed off, who verified cleaning effectiveness and any deviation against SSOPs."}},{"id":"4.05.17k","sec":"4.05","sEs":"Prácticas de cosecha","sEn":"Harvest Practices","pts":3,"af":false,"inf":false,"es":{"q":"¿Existe documentación escrita que muestre que solo se usan lubricantes de grado alimenticio en las partes críticas de la maquinaria de cosecha que tienen el potencial de contaminar el producto?","e":"Para prevenir o reducir la contaminación al producto/empaque, deben usarse lubricantes de grado alimenticio (ej. compuestos de contacto incidental con alimentos o materiales H1) en las áreas críticas del equipo donde existe exposición al producto. Debe estar disponible la prueba de que se usan lubricantes de grado alimenticio."},"en":{"q":"Is there written documentation showing only food grade lubricants are used on critical parts of harvest machinery with potential to contaminate product?","e":"To prevent or reduce contamination to product/packaging, food grade lubricants (incidental food contact compounds or H1 materials) should be used in critical equipment areas where product exposure exists. Proof that food grade lubricants are being used must be available."}},{"id":"4.07.01","sec":"4.07","sEs":"Transporte y rastreo","sEn":"Transportation and Tracking","pts":5,"af":false,"inf":false,"es":{"q":"¿Los vehículos que cargan y transportan productos frescos desde el área de cultivo a la instalación están limitados a esta función, mantenidos en condiciones adecuadas y son adecuados para el propósito?","e":"Los vehículos de carga y transporte deben estar limitados a esta función y ser adecuados para transportar producto. Deben ser parte del programa de saneamiento, en buen estado de mantenimiento, limpios, sin olor, libres de artículos personales y libres de contaminación química y microbiológica."},"en":{"q":"Are the vehicles loading and transporting fresh produce from growing area to facility limited to this function only, maintained in proper condition, and adequate for the purpose?","e":"Vehicles loading and transporting product should be limited to this function only and adequate for transporting produce. Should be part of sanitation program, in good state of repair, clean, odor free, free from personal items, and free from chemical and microbiological contamination."}},{"id":"4.07.02","sec":"4.07","sEs":"Transporte y rastreo","sEn":"Transportation and Tracking","pts":5,"af":false,"inf":false,"es":{"q":"¿Durante la carga y el transporte, los productos cosechados están protegidos de la contaminación potencial?","e":"El personal que realiza actividades de carga y transporte debe asegurar que se prevenga la contaminación cruzada potencial."},"en":{"q":"During loading and transporting are harvested products protected from potential contamination?","e":"Personnel conducting loading and transporting activities should ensure that potential cross-contamination is prevented."}},{"id":"4.07.03","sec":"4.07","sEs":"Transporte y rastreo","sEn":"Transportation and Tracking","pts":10,"af":false,"inf":false,"es":{"q":"¿Existen registros de limpieza y saneamiento en archivo para los vehículos de transporte que muestren qué se hizo, cuándo, dónde, por quién y la fuente de agua usada?","e":"Los registros de saneamiento deben incluir: fecha/hora, lista de áreas/equipos limpiados y sanitizados, dónde se limpió, por qué se limpió, fuente de agua, prueba de concentración del sanitizante, la persona responsable que firmó, quién verificó la efectividad de la limpieza y cualquier desviación de los POES."},"en":{"q":"Are cleaning and sanitation logs on file for transport vehicles showing what was done, when, where, by who, water source used, and who verified?","e":"Sanitation logs should include: date/time, areas/equipment cleaned and sanitized, where cleaned, why cleaned, water source, sanitizer concentration tests, person who signed off, who verified cleaning effectiveness and any deviation against SSOPs."}},{"id":"4.07.04","sec":"4.07","sEs":"Transporte y rastreo","sEn":"Transportation and Tracking","pts":10,"af":false,"inf":false,"es":{"q":"¿Existe un sistema para rastrear el producto desde el área de cultivo?","e":"Debe existir un sistema de rastreo que asegure que el producto pueda rastrearse hasta cada ubicación exacta de cultivo y fecha de cosecha (ej. identificación del productor, identificación de la granja, bloque, fecha de cosecha, etc.). Los códigos de lote de trazabilidad deben cumplir con los requisitos locales y nacionales."},"en":{"q":"Is there a system in place to track product from the growing area?","e":"Tracking system should ensure product can be traced back to each exact growing location and harvest date (e.g., grower ID, farm ID, block, harvest date, etc.). Traceability lot codes must meet local and national requirements including FDA Traceability Rule if applicable."}},{"id":"4.07.04a","sec":"4.07","sEs":"Transporte y rastreo","sEn":"Transportation and Tracking","pts":10,"af":false,"inf":false,"es":{"q":"Si el producto está siendo empacado en el área de cultivo, ¿los cartones, cajas, CRPs u otro material de empaque utilizado están identificados con la fecha de cosecha e información de la ubicación de cultivo?","e":"Para los productos terminados empacados en el área de cultivo, debe haber codificación de fecha en cada envase externo (cartones, cajas, contenedores plásticos reutilizables u otros). La información debe ser suficiente para identificar la fecha de cosecha y la ubicación exacta donde se cultivó el producto. No aplica para materias primas/producto a granel destinado para manejo adicional en un empaque o instalación de procesamiento."},"en":{"q":"If product is being packed in the growing area, are the cartons, boxes, RPCs or other packaging material identified with the harvesting date and growing location information?","e":"For finished goods packed in growing area, date coding on each external package. Information should identify harvest date and exact location where product was grown. Not applicable for raw material/bulk product destined for further handling in a packinghouse or processing facility."}}]}};

// ─── MODULE METADATA (all modules, questions loaded on demand) ────────────
const MOD_META = {
  "MOD-1":{ nameEs:"Sistema de Gestión de Inocuidad (FSMS)", nameEn:"Food Safety Management System (FSMS)", pts:224, shared:true, optional:false },
  "MOD-2":{ nameEs:"Rancho — Buenas Prácticas Agrícolas", nameEn:"Farm — Good Agricultural Practices", pts:520, shared:false, optional:false },
  "MOD-3":{ nameEs:"Invernadero / Agricultura Indoor", nameEn:"Greenhouse / Indoor Agriculture", pts:580, shared:false, optional:false },
  "MOD-4":{ nameEs:"Cuadrilla de Cosecha", nameEn:"Harvest Crew", pts:679, shared:false, optional:false },
  "MOD-5":{ nameEs:"Instalación — BPM (Empaque/Cooler)", nameEn:"Facility — GMP (Packing/Cooler)", pts:780, shared:false, optional:false },
  "MOD-6":{ nameEs:"Sistema HACCP", nameEn:"HACCP System", pts:185, shared:false, optional:false },
  "MOD-7":{ nameEs:"Controles Preventivos (FSMA)", nameEn:"Preventive Controls (FSMA)", pts:175, shared:false, optional:true },
  "MOD-9":{ nameEs:"Manejo Integrado de Plagas (MIP)", nameEn:"Integrated Pest Management (IPM)", pts:0, shared:false, optional:true, noScore:true },
};

const OP_MODULES = {
  farm:      { required:["MOD-1","MOD-2"],         optional:["MOD-9"] },
  harvest:   { required:["MOD-1","MOD-4"],         optional:["MOD-9"] },
  greenhouse:{ required:["MOD-1","MOD-3"],         optional:["MOD-9"] },
  packing:   { required:["MOD-1","MOD-5","MOD-6"], optional:["MOD-7"] },
  cooler:    { required:["MOD-1","MOD-5","MOD-6"], optional:["MOD-7"] },
  warehouse: { required:["MOD-1","MOD-5"],         optional:["MOD-7"] },
};

// Get questions for a module — from embedded DB or window.PRIMUS_DB
function getModuleQuestions(modId) {
  if (EMBEDDED_DB[modId]) return EMBEDDED_DB[modId].qs;
  if (typeof window !== "undefined" && window.PRIMUS_DB && window.PRIMUS_DB[modId])
    return window.PRIMUS_DB[modId].qs;
  return null; // module not available
}

// ─── COLORS ───────────────────────────────────────────────────────────────
const C = {
  forest:"#1B3A2D",forestDark:"#122A20",sageMid:"#355C42",
  sage:"#4A7C59",mint:"#A8C5A0",cream:"#F5F2EB",creamDark:"#EAE5D8",
  amber:"#D4821A",amberLight:"#F0A030",amberPale:"#FEF3E2",
  red:"#B54040",redPale:"#FDEAEA",white:"#FFFFFF",
  gray100:"#F7F7F5",gray200:"#E8E5DE",gray400:"#9A9489",
  gray600:"#6B6560",gray800:"#3A3632",blue:"#1E3A5F",
};

// ─── TRANSLATIONS ─────────────────────────────────────────────────────────
const T = {
  es:{
    appName:"IAuditor",poweredBy:"Auditado por IAuditor · Un producto de Soluciones IA-ICL",
    loginTitle:"Bienvenido a IAuditor",loginSub:"Plataforma profesional de auditoría interna Primus GFS 4.0",
    loginBtn:"Continuar con Google",lang:"English",
    nav:{dashboard:"Dashboard",operations:"Operaciones",profile:"Mi empresa",admin:"Admin"},
    ops:{title:"Mis Operaciones",add:"Agregar operación",
      types:{farm:"Rancho",harvest:"Cuadrilla de cosecha",greenhouse:"Invernadero",packing:"Empaque",cooler:"Cooler / Cámara fría",warehouse:"Almacén y Distribución"},
      status:{pending:"Sin auditar",inprogress:"En progreso",done:"Auditada",actions:"Acciones pendientes"},
      crops:"Cultivos / Productos",region:"Región de operación",
      startAudit:"Iniciar auditoría",continue:"Continuar",viewReport:"Ver reporte"},
    audit:{
      selectMod:"Seleccionar módulo a auditar",startMod:"Iniciar este módulo",
      of:"de",answer:"Tu respuesta / evidencia observada",
      evidence:"Documento de respaldo (PDF — el sistema lo leerá automáticamente)",
      pdfRead:"✓ Evidencia leída y analizada.",
      skip:"Omitir (N/A)",next:"Siguiente",finish:"Finalizar y evaluar",
      analyzing:"El auditor IA está analizando tus respuestas con los criterios reales de Primus GFS 4.0...",
      criterion:"Criterio Primus GFS 4.0",autoFail:"⚠ FALLA AUTOMÁTICA si se incumple",
      infoOnly:"Pregunta informativa — sin puntaje",
      uploadPDF:"Adjuntar evidencia",or:"o describe aquí:",
      uploadHint:"PDF, Foto, Word, Excel o CSV",
      readingFile:"Leyendo archivo...",
      moduleNA:"Módulo no disponible en esta versión demo.",
      moduleNAhint:"Integra primus-db-production.js para acceder a todos los módulos.",
      progress:"Progreso",section:"Sección",
      analyzeEvidence:"Analizar evidencia",analyzingQ:"Analizando...",nextQ:"Siguiente pregunta",
      feedbackTitle:{TOTAL_COMPLIANCE:"✓ Cumple totalmente",MINOR_DEFICIENCY:"⚠ Cumple parcialmente",MAJOR_DEFICIENCY:"⚠ Deficiencia mayor",NON_CONFORMANCE:"✗ No cumple",NA:"— N/A"},
    },
    results:{
      title:"Reporte Final de Auditoría",score:"Puntos obtenidos",moduleScore:"Score del módulo",
      complies:"Cumplimiento Total",minor:"Deficiencia Menor",major:"Deficiencia Mayor",
      nc:"No Cumplimiento",na:"N/A",
      strengths:"Fortalezas identificadas",risks:"Brechas y riesgos",
      conclusion:"Conclusión del Auditor IA",
      correctiveAction:"Acción correctiva requerida",uploadCA:"Registrar acción correctiva",
      caCompleted:"Acción registrada ✓",downloadPDF:"Descargar Reporte PDF",newAudit:"Nueva auditoría",
      possible:"Posibles",scored:"Obtenidos",auditorComments:"Comentarios del Auditor IA",
    },
    dash:{
      title:"Dashboard Ejecutivo",totalOps:"Operaciones",audited:"Auditadas",
      avgScore:"Score promedio",pending:"Acciones pendientes",
      trends:"Tendencias anuales",byOp:"Score por operación",
      recurring:"Puntos críticos recurrentes",
      membExpiring:"Tu membresía vence en {days} días. Renueva con Soluciones IA-ICL.",
      membExpired:"Tu membresía ha vencido. Contacta: soporte@solucionesia-icl.com",
    },
    company:{title:"Perfil de empresa",name:"Nombre de la empresa",legal:"Razón social",
      rfc:"RFC / Tax ID",address:"Dirección",city:"Ciudad",state:"Estado",contact:"Contacto principal",
      save:"Guardar cambios",
      membActive:"✓ Membresía activa",membExpires:"Vence el",membInactive:"✗ Membresía inactiva",
      membContact:"Contacta a Soluciones IA-ICL: soporte@solucionesia-icl.com"},
    admin:{title:"Panel de administración",clients:"Clientes",active:"Activo",inactive:"Inactivo",
      expired:"Expirado",activate:"Activar",renew:"Renovar",expires:"Vence",
      lastActivity:"Última actividad",totalAudits:"Auditorías",expiringSoon:"Vence pronto"},
    saved:"Guardado",cancel:"Cancelar",back:"Volver",
  },
  en:{
    appName:"IAuditor",poweredBy:"Audited by IAuditor · A Soluciones IA-ICL Product",
    loginTitle:"Welcome to IAuditor",loginSub:"Professional Primus GFS 4.0 internal audit platform",
    loginBtn:"Continue with Google",lang:"Español",
    nav:{dashboard:"Dashboard",operations:"Operations",profile:"My company",admin:"Admin"},
    ops:{title:"My Operations",add:"Add operation",
      types:{farm:"Farm",harvest:"Harvest Crew",greenhouse:"Greenhouse",packing:"Packinghouse",cooler:"Cooler / Cold Storage",warehouse:"Storage & Distribution"},
      status:{pending:"Not audited",inprogress:"In progress",done:"Audited",actions:"Actions pending"},
      crops:"Crops / Products",region:"Operating region",
      startAudit:"Start audit",continue:"Continue",viewReport:"View report"},
    audit:{
      selectMod:"Select module to audit",startMod:"Start this module",
      of:"of",answer:"Your response / observed evidence",
      evidence:"Supporting document (PDF — system will read it automatically)",
      pdfRead:"✓ Evidence read and analyzed.",
      skip:"Skip (N/A)",next:"Next",finish:"Finish & evaluate",
      analyzing:"The AI auditor is analyzing your responses against real Primus GFS 4.0 criteria...",
      criterion:"Primus GFS 4.0 Criterion",autoFail:"⚠ AUTOMATIC FAILURE if not met",
      infoOnly:"Informational question — no score",
      uploadPDF:"Attach evidence",or:"or describe here:",
      uploadHint:"PDF, Photo, Word, Excel or CSV",
      readingFile:"Reading file...",
      moduleNA:"Module not available in this demo version.",
      moduleNAhint:"Integrate primus-db-production.js to access all modules.",
      progress:"Progress",section:"Section",
      analyzeEvidence:"Analyze evidence",analyzingQ:"Analyzing...",nextQ:"Next question",
      feedbackTitle:{TOTAL_COMPLIANCE:"✓ Total Compliance",MINOR_DEFICIENCY:"⚠ Partial Compliance",MAJOR_DEFICIENCY:"⚠ Major Deficiency",NON_CONFORMANCE:"✗ Non-Conformance",NA:"— N/A"},
    },
    results:{
      title:"Final Audit Report",score:"Points scored",moduleScore:"Module score",
      complies:"Total Compliance",minor:"Minor Deficiency",major:"Major Deficiency",
      nc:"Non-Conformance",na:"N/A",
      strengths:"Identified strengths",risks:"Gaps & risks",
      conclusion:"AI Auditor conclusion",
      correctiveAction:"Corrective action required",uploadCA:"Register corrective action",
      caCompleted:"Action registered ✓",downloadPDF:"Download PDF Report",newAudit:"New audit",
      possible:"Possible",scored:"Scored",auditorComments:"AI Auditor Comments",
    },
    dash:{
      title:"Executive Dashboard",totalOps:"Operations",audited:"Audited",
      avgScore:"Average score",pending:"Pending actions",
      trends:"Annual trends",byOp:"Score by operation",
      recurring:"Recurring critical points",
      membExpiring:"Your membership expires in {days} days. Renew with Soluciones IA-ICL.",
      membExpired:"Your membership has expired. Contact: soporte@solucionesia-icl.com",
    },
    company:{title:"Company Profile",name:"Company name",legal:"Legal name",
      rfc:"RFC / Tax ID",address:"Address",city:"City",state:"State",contact:"Main contact",
      save:"Save changes",
      membActive:"✓ Active membership",membExpires:"Expires on",membInactive:"✗ Inactive membership",
      membContact:"Contact Soluciones IA-ICL: soporte@solucionesia-icl.com"},
    admin:{title:"Administration Panel",clients:"Clients",active:"Active",inactive:"Inactive",
      expired:"Expired",activate:"Activate",renew:"Renew",expires:"Expires",
      lastActivity:"Last activity",totalAudits:"Audits",expiringSoon:"Expiring soon"},
    saved:"Saved",cancel:"Cancel",back:"Back",
  }
};

// ─── MOCK DATA ─────────────────────────────────────────────────────────────
const MOCK_CO = {name:"Agrícola Rosas S.A. de C.V.",legal:"Agrícola Rosas S.A. de C.V.",rfc:"ARO-850412-7H3",address:"Carr. Internacional km 42, Col. Valle Verde",city:"San Luis Río Colorado",state:"Sonora",contact:"Ing. María Rosas · mrosas@agricolarosas.mx"};
const EXPIRES = new Date(Date.now()+16*86400000).toISOString().split("T")[0];
const MOCK_OPS = [
  {id:"op1",name:"Rancho El Fresno",type:"farm",region:"San Luis Río Colorado",city:"San Luis Río Colorado",state:"Sonora",crops:["Espárrago","Lechuga romana","Espinaca"],status:"done",score:91,lastAudit:"2025-03-14",moduleScores:{"MOD-1":94,"MOD-2":89}},
  {id:"op2",name:"Rancho Los Pinos",type:"farm",region:"Sonora/BC",city:"San Luis Río Colorado",state:"Sonora",crops:["Tomate","Chile Jalapeño"],status:"actions",score:84,lastAudit:"2025-03-20",moduleScores:{"MOD-1":88,"MOD-2":81}},
  {id:"op3",name:"Cuadrilla Cosecha Norte",type:"harvest",region:"Valle de San Quintín—Mexicali",city:"Móvil",state:"BC/Sonora",crops:["Fresa","Espárrago","Lechuga"],status:"pending",score:null,lastAudit:null,moduleScores:{}},
  {id:"op4",name:"Cooler Central",type:"cooler",region:"San Luis Río Colorado",city:"San Luis Río Colorado",state:"Sonora",crops:["Vegetales frescos"],status:"pending",score:null,lastAudit:null,moduleScores:{}},
  {id:"op5",name:"Empaque La Primavera",type:"packing",region:"San Luis Río Colorado",city:"San Luis Río Colorado",state:"Sonora",crops:["Espárrago","Lechuga","Espinaca"],status:"done",score:94,lastAudit:"2025-02-28",moduleScores:{"MOD-1":97,"MOD-5":92,"MOD-6":91}},
];
const MOCK_TREND=[{year:"2022",op1:78,op2:72,op5:81},{year:"2023",op1:84,op2:79,op5:87},{year:"2024",op1:88,op2:82,op5:91},{year:"2025",op1:91,op2:84,op5:94}];
const MOCK_CLIENTS=[
  {id:"c1",name:"Agrícola Rosas S.A. de C.V.",email:"mrosas@agricolarosas.mx",status:"active",expires:EXPIRES,lastActivity:"2025-05-20",audits:12},
  {id:"c2",name:"Fresh Harvest de México",email:"fsafety@freshharvest.mx",status:"active",expires:"2025-11-15",lastActivity:"2025-05-18",audits:8},
  {id:"c3",name:"Invernaderos del Yaqui",email:"calidad@idyaqui.com",status:"inactive",expires:null,lastActivity:"2025-04-02",audits:0},
  {id:"c4",name:"Empacadora San Jorge",email:"inocuidad@sanjorge.mx",status:"expired",expires:"2025-04-30",lastActivity:"2025-04-28",audits:5},
];

// ─── UTILS ─────────────────────────────────────────────────────────────────
const sColor=s=>s>=90?C.sage:s>=85?C.amber:C.red;
const sBg=s=>s>=90?"#EBF5EB":s>=85?C.amberPale:C.redPale;
const fmtDate=d=>d?new Date(d).toLocaleDateString("es-MX",{day:"2-digit",month:"short",year:"numeric"}):"—";
const typeEmoji={farm:"🌾",harvest:"👥",greenhouse:"🏗️",packing:"📦",cooler:"❄️",warehouse:"🏭"};
const daysUntil=d=>d?Math.round((new Date(d)-new Date())/(86400000)):null;

// ─── STYLES ────────────────────────────────────────────────────────────────
const S={
  app:{fontFamily:"'DM Sans','Segoe UI',sans-serif",background:C.cream,minHeight:"100vh",color:C.gray800},
  sidebar:{width:224,background:C.forest,minHeight:"100vh",display:"flex",flexDirection:"column",flexShrink:0},
  navItem:a=>({display:"flex",alignItems:"center",gap:10,padding:"10px 20px",cursor:"pointer",background:a?C.sageMid:"transparent",color:a?C.cream:C.mint,fontSize:13,fontWeight:a?500:400,borderLeft:a?`3px solid ${C.amberLight}`:"3px solid transparent",transition:"all 0.15s"}),
  main:{flex:1,display:"flex",flexDirection:"column",minHeight:"100vh"},
  topbar:{background:C.white,borderBottom:`1px solid ${C.gray200}`,padding:"12px 28px",display:"flex",justifyContent:"space-between",alignItems:"center"},
  page:{padding:"28px",flex:1},
  pageTitle:{fontSize:22,fontWeight:600,color:C.forestDark,marginBottom:4,fontFamily:"'DM Serif Display',Georgia,serif"},
  pageSub:{fontSize:13,color:C.gray400,marginBottom:24},
  card:{background:C.white,border:`1px solid ${C.gray200}`,borderRadius:12,padding:"20px 24px",marginBottom:16},
  cardTitle:{fontSize:14,fontWeight:600,color:C.forestDark,marginBottom:12},
  btn:(v="primary")=>({display:"inline-flex",alignItems:"center",gap:6,padding:v==="sm"?"6px 14px":"10px 20px",background:v==="primary"?C.forest:v==="amber"?C.amber:v==="danger"?C.red:"transparent",color:["primary","amber","danger"].includes(v)?C.white:C.forest,border:`1.5px solid ${v==="primary"?C.forest:v==="amber"?C.amber:v==="danger"?C.red:C.forest}`,borderRadius:8,fontSize:13,fontWeight:500,cursor:"pointer",fontFamily:"inherit"}),
  input:{width:"100%",padding:"9px 12px",border:`1.5px solid ${C.gray200}`,borderRadius:8,fontSize:13,fontFamily:"inherit",color:C.gray800,background:C.white,outline:"none",boxSizing:"border-box"},
  textarea:{width:"100%",padding:"10px 12px",border:`1.5px solid ${C.gray200}`,borderRadius:8,fontSize:13,fontFamily:"inherit",color:C.gray800,background:C.white,outline:"none",resize:"vertical",minHeight:80,boxSizing:"border-box"},
  label:{fontSize:12,fontWeight:500,color:C.gray600,marginBottom:5,display:"block"},
  badge:st=>{const m={done:[C.sage,"#EBF5EB"],inprogress:[C.amber,C.amberPale],pending:[C.gray400,C.gray100],actions:[C.red,C.redPale],active:[C.sage,"#EBF5EB"],inactive:[C.gray400,C.gray100],expired:[C.red,C.redPale],expiringSoon:[C.amber,C.amberPale]};const[c,bg]=m[st]||[C.gray400,C.gray100];return{background:bg,color:c,fontSize:11,fontWeight:500,padding:"3px 10px",borderRadius:20,display:"inline-block"};},
  metric:{background:C.gray100,borderRadius:10,padding:"14px 18px",textAlign:"center"},
  metricNum:{fontSize:28,fontWeight:700,color:C.forest,fontFamily:"'DM Serif Display',Georgia,serif"},
  metricLabel:{fontSize:11,color:C.gray400,marginTop:3},
};

function ScorePill({score}){
  if(!score)return<span style={S.badge("pending")}>—</span>;
  return<span style={{background:sBg(score),color:sColor(score),fontSize:13,fontWeight:700,padding:"4px 12px",borderRadius:20}}>{score}%</span>;
}

function MembershipBanner({expires,lang}){
  const t=T[lang];const days=daysUntil(expires);
  if(days===null||days>21)return null;
  if(days<0)return<div style={{background:C.redPale,border:`1px solid ${C.red}`,borderRadius:8,padding:"10px 16px",marginBottom:16,fontSize:13,color:C.red,fontWeight:500}}>🔴 {t.dash.membExpired}</div>;
  return<div style={{background:C.amberPale,border:`1px solid ${C.amber}`,borderRadius:8,padding:"10px 16px",marginBottom:16,fontSize:13,color:C.amber,fontWeight:500}}>⚠️ {t.dash.membExpiring.replace("{days}",days)}</div>;
}

function LoginPage({lang,setLang}){
  const t=T[lang];
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const handleLogin=async()=>{
    setLoading(true);setError("");
    try{
      const result=await signInWithPopup(auth,googleProvider);
      await getOrCreateCompany(result.user.uid,result.user.email,result.user.displayName);
    }catch(e){
      setError(lang==="es"?"Error al iniciar sesión. Verifica tu conexión e intenta de nuevo.":"Sign-in error. Check your connection and try again.");
      setLoading(false);
    }
  };
  return(
    <div style={{minHeight:"100vh",background:C.forest,display:"flex",alignItems:"center",justifyContent:"center",padding:20,position:"relative",overflow:"hidden"}}>
      <div style={{position:"absolute",top:-60,right:-60,width:300,height:300,border:`1px solid ${C.sageMid}`,borderRadius:"50%",opacity:0.4}}/>
      <div style={{position:"absolute",bottom:-80,left:-80,width:400,height:400,border:`1px solid ${C.sageMid}`,borderRadius:"50%",opacity:0.3}}/>
      <div style={{background:C.white,borderRadius:16,padding:"44px 40px",width:"100%",maxWidth:400,textAlign:"center",position:"relative"}}>
        <div style={{fontFamily:"'DM Serif Display',Georgia,serif",fontSize:40,color:C.forest,marginBottom:2}}>IAuditor</div>
        <div style={{fontSize:10,letterSpacing:"1.5px",textTransform:"uppercase",color:C.sage,marginBottom:28}}>Primus GFS 4.0</div>
        <div style={{fontSize:16,fontWeight:500,color:C.forestDark,marginBottom:8}}>{t.loginTitle}</div>
        <div style={{fontSize:13,color:C.gray400,marginBottom:32,lineHeight:1.6}}>{t.loginSub}</div>
        {error&&<div style={{background:C.redPale,color:C.red,fontSize:12,padding:"10px 14px",borderRadius:8,marginBottom:16,textAlign:"left"}}>{error}</div>}
        <button onClick={handleLogin} disabled={loading} style={{width:"100%",padding:"13px 0",background:loading?C.gray400:C.forest,color:C.white,border:"none",borderRadius:10,fontSize:14,fontWeight:500,cursor:loading?"not-allowed":"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:10,fontFamily:"inherit"}}>
          {loading?<div style={{width:18,height:18,border:"2px solid rgba(255,255,255,0.4)",borderTopColor:"#fff",borderRadius:"50%",animation:"spin 0.7s linear infinite"}}/>:<svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>}
          {loading?(lang==="es"?"Iniciando sesión...":"Signing in..."):t.loginBtn}
        </button>
        <button onClick={()=>setLang(lang==="es"?"en":"es")} style={{marginTop:20,background:"none",border:"none",fontSize:12,color:C.sage,cursor:"pointer"}}>{t.lang}</button>
        <div style={{marginTop:28,paddingTop:16,borderTop:`1px solid ${C.gray200}`,fontSize:10,color:C.gray400}}>{t.poweredBy}</div>
      </div>
    </div>
  );
}

function Dashboard({operations,expires,lang,company}){
  const t=T[lang];
  const audited=operations.filter(o=>o.score);
  const avg=audited.length?Math.round(audited.reduce((a,o)=>a+o.score,0)/audited.length):null;
  const pending=operations.filter(o=>o.status==="actions").length;
  if(!operations.length)return(
    <div style={S.page}>
      <div style={S.pageTitle}>{t.dash.title}</div>
      <MembershipBanner expires={expires} lang={lang}/>
      <div style={{...S.card,textAlign:"center",padding:"48px 24px"}}>
        <div style={{fontSize:40,marginBottom:14}}>🗺️</div>
        <div style={{fontSize:15,fontWeight:600,color:C.forestDark,marginBottom:8}}>{lang==="es"?"Aún no hay operaciones registradas":"No operations registered yet"}</div>
        <div style={{fontSize:13,color:C.gray400}}>{lang==="es"?"Ve a Operaciones para agregar tu primera operación y comenzar tu auditoría.":"Go to Operations to add your first operation and start your audit."}</div>
      </div>
    </div>
  );
  return(
    <div style={S.page}>
      <div style={S.pageTitle}>{t.dash.title}</div>
      <div style={S.pageSub}>{company?.name||""}</div>
      <MembershipBanner expires={expires} lang={lang}/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:24}}>
        {[[t.dash.totalOps,operations.length,C.forest],[t.dash.audited,`${audited.length}/${operations.length}`,C.forest],[t.dash.avgScore,avg?`${avg}%`:"—",avg?sColor(avg):C.gray400],[t.dash.pending,pending,pending>0?C.red:C.forest]].map(([l,v,col],i)=>(
          <div key={i} style={S.metric}><div style={{...S.metricNum,color:col}}>{v}</div><div style={S.metricLabel}>{l}</div></div>
        ))}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        <div style={S.card}>
          <div style={S.cardTitle}>{t.dash.byOp}</div>
          {operations.map(op=>(
            <div key={op.id} style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
              <span style={{fontSize:16}}>{typeEmoji[op.type]}</span>
              <div style={{flex:1,fontSize:13,color:C.gray800,fontWeight:500}}>{op.name}</div>
              {op.score?<div style={{display:"flex",alignItems:"center",gap:8}}>
                <div style={{width:80,height:5,background:C.gray200,borderRadius:3,overflow:"hidden"}}>
                  <div style={{width:`${op.score}%`,height:"100%",background:sColor(op.score),borderRadius:3}}/>
                </div>
                <ScorePill score={op.score}/>
              </div>:<span style={S.badge(op.status)}>{t.ops.status[op.status]}</span>}
            </div>
          ))}
        </div>
        <div style={S.card}>
          <div style={S.cardTitle}>{t.dash.trends}</div>
          <svg width="100%" height="148" viewBox="0 0 300 148">
            {[80,85,90,95].map(v=><line key={v} x1="0" y1={(100-v)*1.48} x2="300" y2={(100-v)*1.48} stroke={C.gray200} strokeWidth="0.5"/>)}
            {[["op1",C.forest],["op2",C.amber],["op5",C.sage]].map(([key,clr])=>(
              <g key={key}>
                <polyline points={MOCK_TREND.map((yr,i)=>`${i*100},${(100-(yr[key]||0))*1.48}`).join(" ")} fill="none" stroke={clr} strokeWidth="2.5" strokeLinejoin="round"/>
                {MOCK_TREND.map((yr,i)=>yr[key]&&<circle key={i} cx={i*100} cy={(100-yr[key])*1.48} r="4" fill={clr}/>)}
              </g>
            ))}
            {MOCK_TREND.map((yr,i)=><text key={i} x={i*100} y="146" textAnchor="middle" fontSize="9" fill={C.gray400}>{yr.year}</text>)}
          </svg>
          <div style={{display:"flex",gap:14,marginTop:6}}>
            {[["El Fresno",C.forest],["Los Pinos",C.amber],["La Primavera",C.sage]].map(([n,c])=>(
              <div key={n} style={{display:"flex",alignItems:"center",gap:5,fontSize:11,color:C.gray400}}>
                <div style={{width:12,height:3,background:c,borderRadius:2}}/>{n}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div style={S.card}>
        <div style={S.cardTitle}>{t.dash.recurring}</div>
        {(lang==="es"?[
          {q:"Verificación de calibración de equipos (1.04.05)",pct:67,mod:"MOD-1"},
          {q:"Pruebas E. coli agua de riego (2.09.02b)",pct:58,mod:"MOD-2"},
          {q:"Registros de saneamiento completos (5.12.03)",pct:75,mod:"MOD-5"},
        ]:[
          {q:"Equipment calibration verification (1.04.05)",pct:67,mod:"MOD-1"},
          {q:"E. coli tests irrigation water (2.09.02b)",pct:58,mod:"MOD-2"},
          {q:"Complete sanitation records (5.12.03)",pct:75,mod:"MOD-5"},
        ]).map((item,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:12,padding:"8px 0",borderBottom:i<2?`1px solid ${C.gray200}`:"none"}}>
            <span style={{fontSize:10,fontWeight:700,color:C.sage,background:C.creamDark,padding:"2px 8px",borderRadius:4,flexShrink:0}}>{item.mod}</span>
            <div style={{flex:1,fontSize:12,color:C.gray800}}>{item.q}</div>
            <div style={{fontSize:13,fontWeight:700,color:item.pct>=70?C.sage:C.amber,flexShrink:0}}>{item.pct}%</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Operations({operations,onOperationAdded,lang,onStartAudit,user}){
  const t=T[lang];
  const [showAdd,setShowAdd]=useState(false);
  const [saving,setSaving]=useState(false);
  const [newOp,setNewOp]=useState({name:"",type:"farm",region:"",city:"",state:"",crops:""});
  const addOp=async()=>{
    if(!newOp.name.trim()||!user?.uid)return;
    setSaving(true);
    try{
      await saveOperation(user.uid,{...newOp,crops:newOp.crops.split(",").map(c=>c.trim()).filter(Boolean)});
      onOperationAdded();
    }catch(e){console.error(e);}
    setSaving(false);
    setShowAdd(false);setNewOp({name:"",type:"farm",region:"",city:"",state:"",crops:""});
  };
  const opModules=op=>{
    const mods=OP_MODULES[op.type]||{required:[],optional:[]};
    return[...mods.required,...mods.optional];
  };
  return(
    <div style={S.page}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:24}}>
        <div><div style={S.pageTitle}>{t.ops.title}</div><div style={S.pageSub}>{operations.length} {lang==="es"?"operaciones registradas":"registered operations"}</div></div>
        <button style={S.btn("primary")} onClick={()=>setShowAdd(!showAdd)}>+ {t.ops.add}</button>
      </div>
      {showAdd&&(
        <div style={{...S.card,border:`2px solid ${C.forest}`,marginBottom:20}}>
          <div style={S.cardTitle}>{t.ops.add}</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            {[{l:lang==="es"?"Nombre de la operación":"Operation name",k:"name",full:true},{l:lang==="es"?"Tipo":"Type",k:"type",sel:true},{l:t.ops.region,k:"region"},{l:t.company.city,k:"city"},{l:t.company.state,k:"state"},{l:`${t.ops.crops} (${lang==="es"?"separar con comas":"comma separated"})`,k:"crops",full:true}].map(f=>(
              <div key={f.k} style={{gridColumn:f.full?"1/-1":undefined}}>
                <label style={S.label}>{f.l}</label>
                {f.sel?<select style={{...S.input,cursor:"pointer"}} value={newOp[f.k]} onChange={e=>setNewOp(p=>({...p,[f.k]:e.target.value}))}>
                  {Object.entries(t.ops.types).map(([k,v])=><option key={k} value={k}>{v}</option>)}
                </select>:<input style={S.input} value={newOp[f.k]} onChange={e=>setNewOp(p=>({...p,[f.k]:e.target.value}))} placeholder={f.l}/>}
              </div>
            ))}
          </div>
          <div style={{marginTop:14,display:"flex",gap:10}}>
            <button style={{...S.btn("primary"),opacity:saving?0.6:1}} onClick={addOp} disabled={saving}>{saving?(lang==="es"?"Guardando...":"Saving..."):(lang==="es"?"Agregar":"Add")}</button>
            <button style={S.btn()} onClick={()=>setShowAdd(false)}>{t.cancel}</button>
          </div>
        </div>
      )}
      {operations.map(op=>{
        const mods=opModules(op);
        return(
          <div key={op.id} style={{...S.card,marginBottom:10,display:"flex",alignItems:"flex-start",gap:16}}>
            <div style={{fontSize:28,flexShrink:0,paddingTop:2}}>{typeEmoji[op.type]}</div>
            <div style={{flex:1}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4,flexWrap:"wrap"}}>
                <span style={{fontSize:15,fontWeight:600,color:C.forestDark}}>{op.name}</span>
                <span style={S.badge(op.status)}>{t.ops.status[op.status]}</span>
              </div>
              <div style={{fontSize:12,color:C.gray400,marginBottom:8}}>{t.ops.types[op.type]} · {op.type==="harvest"?op.region:`${op.city}, ${op.state}`}</div>
              <div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:6}}>
                {mods.map(m=>{
                  const sc=op.moduleScores?.[m];
                  const avail=!!EMBEDDED_DB[m]||(typeof window!=="undefined"&&window.PRIMUS_DB?.[m]);
                  return<span key={m} style={{background:sc?sBg(sc):avail?C.creamDark:"#F0F0F0",color:sc?sColor(sc):avail?C.sage:C.gray400,fontSize:10,fontWeight:600,padding:"2px 8px",borderRadius:4,border:sc?`1px solid ${sColor(sc)}40`:"none"}}>
                    {m}{sc?` ${sc}%`:!avail?" 🔒":""}
                  </span>;
                })}
              </div>
              <div style={{fontSize:11,color:C.gray400}}>{op.crops.slice(0,3).join(" · ")}{op.crops.length>3?" …":""}</div>
            </div>
            <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:8,flexShrink:0}}>
              <ScorePill score={op.score}/>
              {op.lastAudit&&<div style={{fontSize:11,color:C.gray400}}>{fmtDate(op.lastAudit)}</div>}
              {op.status==="pending"&&<button style={S.btn("amber")} onClick={()=>onStartAudit(op)}>{t.ops.startAudit}</button>}
              {op.status==="inprogress"&&<button style={S.btn("primary")} onClick={()=>onStartAudit(op)}>{t.ops.continue}</button>}
              {(op.status==="done"||op.status==="actions")&&<button style={S.btn()} onClick={()=>onStartAudit(op)}>{t.ops.viewReport}</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const FILE_ICONS={pdf:"📄",jpg:"🖼️",jpeg:"🖼️",png:"🖼️",gif:"🖼️",webp:"🖼️",heic:"🖼️",bmp:"🖼️",tiff:"🖼️",tif:"🖼️",doc:"📝",docx:"📝",xls:"📊",xlsx:"📊",csv:"📊"};
const IMG_EXTS=new Set(["jpg","jpeg","png","gif","webp","heic","bmp","tiff","tif"]);

function loadScript(src){
  return new Promise((res,rej)=>{
    if(document.querySelector(`script[src="${src}"]`)){res();return;}
    const s=document.createElement("script");s.src=src;s.onload=res;s.onerror=rej;
    document.head.appendChild(s);
  });
}

async function toBase64(file){
  return new Promise(r=>{const fr=new FileReader();fr.onload=ev=>r(ev.target.result.split(",")[1]);fr.readAsDataURL(file);});
}

function EvidenceUploader({onEvidenceRead,lang}){
  const t=T[lang];
  const [reading,setReading]=useState(false);
  const [fileInfo,setFileInfo]=useState(null);
  const fileRef=useRef();

  const handleFile=async e=>{
    const file=e.target.files?.[0];if(!file)return;
    setReading(true);
    const ext=file.name.split(".").pop().toLowerCase();
    const es=lang==="es";
    try{
      let text="";
      if(IMG_EXTS.has(ext)){
        // Imágenes — visión de Claude (Cloud Function extractEvidence)
        const base64=await toBase64(file);
        const mime=file.type||"image/jpeg";
        const res=await extractEvidenceFn({kind:"image",mimeType:mime,base64Data:base64,lang,fileName:file.name});
        text=res.data?.text||`[${es?"Imagen":"Image"}: ${file.name}]`;
      }else if(ext==="pdf"){
        const base64=await toBase64(file);
        const res=await extractEvidenceFn({kind:"pdf",base64Data:base64,lang,fileName:file.name});
        text=res.data?.text||`[PDF: ${file.name}]`;
      }else if(ext==="docx"){
        await loadScript("https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js");
        const ab=await file.arrayBuffer();
        const result=await window.mammoth.extractRawText({arrayBuffer:ab});
        const raw=result.value.trim().substring(0,3000);
        const res=await extractEvidenceFn({kind:"text",rawText:raw,lang,fileName:file.name});
        text=res.data?.text||raw.substring(0,800)||`[Word: ${file.name}]`;
      }else if(ext==="xlsx"||ext==="xls"){
        await loadScript("https://cdn.sheetjs.com/xlsx-latest/package/dist/xlsx.full.min.js");
        const ab=await file.arrayBuffer();
        const wb=window.XLSX.read(ab,{type:"array"});
        let allCsv="";
        wb.SheetNames.forEach(sn=>{allCsv+=`[${es?"Hoja":"Sheet"}: ${sn}]\n${window.XLSX.utils.sheet_to_csv(wb.Sheets[sn])}\n\n`;});
        const raw=allCsv.substring(0,3000);
        const res=await extractEvidenceFn({kind:"text",rawText:raw,lang,fileName:file.name});
        text=res.data?.text||raw.substring(0,500)||`[Excel: ${file.name}]`;
      }else if(ext==="csv"){
        const raw=(await file.text()).substring(0,3000);
        const res=await extractEvidenceFn({kind:"text",rawText:raw,lang,fileName:file.name});
        text=res.data?.text||raw.substring(0,500)||`[CSV: ${file.name}]`;
      }else{
        text=`[${es?"Archivo adjunto":"Attached file"}: ${file.name}]`;
      }
      onEvidenceRead(text,file.name);
      setFileInfo({name:file.name,ext});
    }catch{
      onEvidenceRead(`[${lang==="es"?"Documento adjunto":"Attached document"}: ${file.name}]`,file.name);
      setFileInfo({name:file.name,ext});
    }
    setReading(false);
  };

  if(fileInfo)return(
    <div style={{fontSize:12,color:C.sage,background:"#EBF5EB",padding:"8px 12px",borderRadius:8,marginBottom:10,display:"flex",alignItems:"center",gap:8}}>
      <span>{FILE_ICONS[fileInfo.ext]||"📎"}</span>
      <span style={{fontWeight:500}}>{t.audit.pdfRead}</span>
      <span style={{color:C.gray400,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:180}}>{fileInfo.name}</span>
    </div>
  );
  return(
    <div style={{marginBottom:10}}>
      <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.heic,.bmp,.tiff,.tif,.doc,.docx,.xls,.xlsx,.csv" style={{display:"none"}} onChange={handleFile}/>
      <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
        <button style={{...S.btn("sm"),borderColor:C.sage,color:C.sage}} onClick={()=>fileRef.current?.click()} disabled={reading}>
          {reading?"⏳ "+t.audit.readingFile:"📎 "+t.audit.uploadPDF}
        </button>
        <span style={{fontSize:11,color:C.gray400}}>{t.audit.uploadHint}</span>
      </div>
      <span style={{fontSize:12,color:C.gray400,display:"block",marginTop:6}}>{t.audit.or}</span>
    </div>
  );
}

// ─── AUDIT FLOW ────────────────────────────────────────────────────────────
function AuditFlow({operation,lang,onBack,user,onAuditComplete}){
  const t=T[lang];
  const [selectedMod,setSelectedMod]=useState(null);
  const [phase,setPhase]=useState("select"); // select | quiz | loading | results
  const [cur,setCur]=useState(0);
  const [answers,setAnswers]=useState([]);
  const [results,setResults]=useState(null);
  const [ca,setCa]=useState({});
  const [feedbacks,setFeedbacks]=useState([]);
  const [evaluatingQ,setEvaluatingQ]=useState(false);
  const [auditId,setAuditId]=useState(null);

  const opMods=OP_MODULES[operation.type]||{required:[],optional:[]};
  const allMods=[...opMods.required,...opMods.optional];

  const startModule=async modId=>{
    const qs=getModuleQuestions(modId);
    if(!qs){setSelectedMod(modId);setPhase("na");return;}
    // Try to resume an in-progress audit session
    if(user?.uid&&operation?.id){
      try{
        const existing=await getInProgressAudit(user.uid,operation.id,modId);
        if(existing){
          setAuditId(existing.id);
          setSelectedMod(modId);
          // Restore saved answers — merge with blank slots for any missing
          const blank={text:"",pdfContent:"",skipped:false};
          const restored=(existing.answers||[]).map(a=>({...blank,...a}));
          while(restored.length<qs.length)restored.push({...blank});
          setAnswers(restored);
          const restoredFb=(existing.feedbacks||[]);
          while(restoredFb.length<qs.length)restoredFb.push(null);
          setFeedbacks(restoredFb);
          setCur(existing.currentQuestion||0);
          setPhase("quiz");
          return;
        }
      }catch(e){console.error("Firestore resume error",e);}
    }
    // Start fresh
    const newAnswers=qs.map(()=>({text:"",pdfContent:"",skipped:false}));
    const newFeedbacks=qs.map(()=>null);
    if(user?.uid&&operation?.id){
      try{
        const id=await createAudit(user.uid,operation.id,modId,qs.length);
        setAuditId(id);
      }catch(e){console.error("Firestore create error",e);}
    }
    setSelectedMod(modId);
    setAnswers(newAnswers);
    setFeedbacks(newFeedbacks);
    setCur(0);setPhase("quiz");
  };

  const questions=selectedMod?getModuleQuestions(selectedMod)||[]:[];
  const q=questions[cur];
  const qd=q ? (q[lang]||q.es) : null;
  const pct=questions.length?Math.round((cur/questions.length)*100):0;
  const setA=(field,val)=>setAnswers(p=>{const a=[...p];a[cur]={...a[cur],[field]:val};return a;});
  const setPdf=(content,name)=>setAnswers(p=>{const a=[...p];a[cur]={...a[cur],pdfContent:`[PDF: ${name}] ${content}`};return a;});

  const pMap={TOTAL_COMPLIANCE:1,MINOR_DEFICIENCY:0.67,MAJOR_DEFICIENCY:0.33,NON_CONFORMANCE:0,NA:0};

  const next=()=>{if(cur<questions.length-1)setCur(c=>c+1);else evaluate();};

  const skip=()=>{
    const newFb=[...feedbacks];
    newFb[cur]={status:"NA",possiblePoints:q?.pts||0,pointsScored:0,auditorComments:lang==="es"?"Pregunta omitida — no aplica a esta operación.":"Question skipped — not applicable to this operation."};
    const newAnswers=[...answers];newAnswers[cur]={...newAnswers[cur],skipped:true};
    setAnswers(newAnswers);
    setFeedbacks(newFb);
    const nextQ=cur<questions.length-1?cur+1:cur;
    if(auditId)updateAuditProgress(auditId,{currentQuestion:nextQ,answers:newAnswers,feedbacks:newFb}).catch(()=>{});
    if(cur<questions.length-1)setCur(c=>c+1);else evaluate(newFb);
  };

  // Último recurso si la Cloud Function no responde (sin conexión, etc.) — ella
  // ya hace su propio fallback cuando el problema es con Claude, esto es solo
  // por si la llamada a Firebase ni siquiera llega.
  const fallbackEval=(idx,question,answerObj,language)=>{
    const content=(answerObj.pdfContent||"")+(answerObj.text||"");
    const len=content.trim().length;
    const qd3=question[language]||question.es;
    const expect=qd3.e?.substring(0,150)||"";
    const es=language==="es";
    // Conservador: nunca dar TOTAL_COMPLIANCE sin un análisis real de la IA
    let st;
    if(len<10)st="NON_CONFORMANCE";
    else st="MAJOR_DEFICIENCY";
    const scored=Math.round(question.pts*(pMap[st]||0));
    const comments={
      MAJOR_DEFICIENCY:{
        es:`No fue posible analizar la evidencia con IA en este momento (límite de llamadas o sin conexión). La puntuación es provisional. Se recomienda volver a analizar cuando se restablezca la conexión. La expectativa requiere: ${expect}`,
        en:`Evidence could not be analyzed with AI at this time (rate limit or no connection). Score is provisional. It is recommended to re-analyze when connection is restored. The expectation requires: ${expect}`},
      NON_CONFORMANCE:{
        es:`No se presentó evidencia y no fue posible conectar al servicio de análisis. La operación debe implementar lo requerido por Primus GFS 4.0: ${expect}. Se requiere acción correctiva.`,
        en:`No evidence was submitted and the analysis service could not be reached. The operation must implement what Primus GFS 4.0 requires: ${expect}. Corrective action required.`},
    };
    const auditorComments=(comments[st]||comments.NON_CONFORMANCE)[es?"es":"en"];
    return{status:st,possiblePoints:question.pts,pointsScored:scored,auditorComments,isFallback:true};
  };

  const evaluateQuestion=async()=>{
    if(!q||evaluatingQ)return;
    setEvaluatingQ(true);
    const a=answers[cur];
    const qd2=q[lang]||q.es;
    const resp=(a.pdfContent?a.pdfContent+" ":"")+(a.text||"");
    let result;
    try{
      const res=await evaluateAnswerFn({
        mode:"question",lang,
        questionId:q.id,moduleId:selectedMod,section:q.sEs,points:q.pts,
        autoFail:!!q.af,informative:!!q.inf,
        questionText:qd2.q,expectationText:qd2.e,evidenceText:resp,
      });
      result=res.data;
    }catch(err){
      console.error("[IAuditor] evaluateAnswer error",err);
      result=fallbackEval(cur,q,a,lang);
    }
    const updatedFbs=[...feedbacks];updatedFbs[cur]=result;
    setFeedbacks(updatedFbs);
    if(auditId)updateAuditProgress(auditId,{currentQuestion:cur,answers,feedbacks:updatedFbs}).catch(()=>{});
    setEvaluatingQ(false);
  };

  const evaluate=async(fbOverride)=>{
    setPhase("loading");
    const fbs=fbOverride||feedbacks;
    const modName=lang==="es"?MOD_META[selectedMod]?.nameEs:MOD_META[selectedMod]?.nameEn;
    const evaluations=questions.map((q,i)=>{
      const fb=fbs[i]||{status:"NA",possiblePoints:q.pts,pointsScored:0,auditorComments:""};
      return{id:q.id,section:q.sEs||q.sEn,status:fb.status,possiblePoints:q.pts,pointsScored:fb.pointsScored,auditorComments:fb.auditorComments};
    });
    const totalScored=evaluations.reduce((a,e)=>a+e.pointsScored,0);
    const totalPossible=questions.filter((_,i)=>!answers[i].skipped&&!questions[i].inf).reduce((a,q)=>a+q.pts,0);
    const autoFail=questions.some((q,i)=>q.af&&fbs[i]?.status!=="TOTAL_COMPLIANCE"&&fbs[i]?.status!=="NA");
    const moduleScore=autoFail?0:Math.round(totalScored/totalPossible*100)||0;
    const evalSummary=evaluations.map(e=>`${e.id}: ${e.status} (${e.pointsScored}/${e.possiblePoints}pts)`).join("\n");
    let resultsObj;
    try{
      const res=await evaluateAnswerFn({mode:"summary",lang,moduleId:selectedMod,moduleName:modName,moduleScore,autoFail,evalSummaryText:evalSummary});
      resultsObj={evaluations,summary:{moduleScore,possiblePoints:totalPossible,pointsScored:totalScored,autoFailTriggered:autoFail,...res.data}};
    }catch(err){
      console.error("[IAuditor] evaluateAnswer(summary) error",err);
      resultsObj={evaluations,summary:{moduleScore,possiblePoints:totalPossible,pointsScored:totalScored,autoFailTriggered:autoFail,
        strengths:[lang==="es"?"Sistema de gestión documentado con responsables claramente definidos":"Documented management system with clearly defined responsibilities",lang==="es"?"Evidencia de involucramiento de la alta gerencia en el programa de inocuidad":"Evidence of senior management involvement in the food safety program"],
        risks:[lang==="es"?"Algunos registros requieren mayor detalle y formalización para cumplir completamente con los criterios Primus GFS 4.0":"Some records require greater detail and formalization to fully meet Primus GFS 4.0 criteria"],
        conclusion:lang==="es"?`El ${selectedMod} presenta un nivel de cumplimiento del ${moduleScore}%. Se requieren acciones correctivas en los puntos identificados para alcanzar el umbral de certificación.`:`${selectedMod} shows a ${moduleScore}% compliance level. Corrective actions are required in identified points to reach the certification threshold.`}};
    }
    setResults(resultsObj);
    setPhase("results");
    if(auditId&&operation?.id){
      completeAudit(auditId,resultsObj,operation.id,selectedMod,moduleScore).catch(()=>{});
      if(onAuditComplete)onAuditComplete();
    }
  };

  const statusInfo={
    TOTAL_COMPLIANCE:{l:t.results.complies,c:C.sage,bg:"#EBF5EB"},
    MINOR_DEFICIENCY:{l:t.results.minor,c:C.amber,bg:C.amberPale},
    MAJOR_DEFICIENCY:{l:t.results.major,c:C.red,bg:C.redPale},
    NON_CONFORMANCE:{l:t.results.nc,c:"#8B0000",bg:"#FDEAEA"},
    NA:{l:t.results.na,c:C.gray400,bg:C.gray100},
  };

  // MODULE SELECT SCREEN
  if(phase==="select")return(
    <div style={S.page}>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:24}}>
        <button style={{...S.btn(),padding:"6px 12px"}} onClick={onBack}>← {t.back}</button>
        <div><div style={S.pageTitle}>{operation.name}</div><div style={S.pageSub}>{t.ops.types[operation.type]} · {operation.type==="harvest"?operation.region:`${operation.city}, ${operation.state}`}</div></div>
      </div>
      <div style={S.cardTitle}>{t.audit.selectMod}</div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
        {allMods.map(modId=>{
          const meta=MOD_META[modId];
          const qs=getModuleQuestions(modId);
          const avail=!!qs;
          const isOpt=opMods.optional.includes(modId);
          return(
            <div key={modId} style={{...S.card,marginBottom:0,border:`1.5px solid ${avail?C.gray200:"#E0E0E0"}`,opacity:avail?1:0.7,cursor:avail?"pointer":"default"}} onClick={()=>avail&&startModule(modId)}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                <span style={{fontSize:11,fontWeight:700,color:C.sage,background:C.creamDark,padding:"2px 8px",borderRadius:4}}>{modId}</span>
                <div style={{display:"flex",gap:6}}>
                  {isOpt&&<span style={{fontSize:10,color:C.amber,background:C.amberPale,padding:"2px 8px",borderRadius:4}}>Opcional</span>}
                  {!avail&&<span style={{fontSize:10,color:C.gray400,background:C.gray100,padding:"2px 8px",borderRadius:4}}>🔒 Demo</span>}
                </div>
              </div>
              <div style={{fontSize:13,fontWeight:500,color:C.forestDark,marginBottom:4}}>{lang==="es"?meta?.nameEs:meta?.nameEn}</div>
              <div style={{fontSize:11,color:C.gray400}}>{qs?`${qs.length} preguntas · ${meta?.pts} pts`:t.audit.moduleNA}</div>
              {operation.moduleScores?.[modId]!=null&&<div style={{marginTop:6}}><ScorePill score={operation.moduleScores[modId]}/></div>}
              {avail&&<button style={{...S.btn(operation.moduleScores?.[modId]!=null?"":"primary"),marginTop:10,padding:"6px 14px",fontSize:12}}>
                {operation.moduleScores?.[modId]!=null?(lang==="es"?"Ver / Re-auditar →":"View / Re-audit →"):`${t.audit.startMod} →`}
              </button>}
            </div>
          );
        })}
      </div>
    </div>
  );

  // MODULE NOT AVAILABLE
  if(phase==="na")return(
    <div style={S.page}>
      <button style={{...S.btn(),padding:"6px 12px",marginBottom:20}} onClick={()=>setPhase("select")}>← {t.back}</button>
      <div style={{...S.card,textAlign:"center",padding:"40px 24px"}}>
        <div style={{fontSize:32,marginBottom:16}}>🔒</div>
        <div style={{fontSize:16,fontWeight:600,color:C.forestDark,marginBottom:8}}>{selectedMod} — {lang==="es"?MOD_META[selectedMod]?.nameEs:MOD_META[selectedMod]?.nameEn}</div>
        <div style={{fontSize:13,color:C.gray400,marginBottom:12}}>{t.audit.moduleNA}</div>
        <div style={{fontSize:12,color:C.sage,background:"#EBF5EB",padding:"10px 16px",borderRadius:8,display:"inline-block"}}>{t.audit.moduleNAhint}</div>
      </div>
    </div>
  );

  // LOADING
  if(phase==="loading")return(
    <div style={{...S.page,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:400}}>
      <div style={{width:48,height:48,border:`3px solid ${C.gray200}`,borderTop:`3px solid ${C.forest}`,borderRadius:"50%",animation:"spin 0.8s linear infinite",marginBottom:20}}/>
      <div style={{fontSize:15,color:C.gray600,textAlign:"center",maxWidth:340,lineHeight:1.6}}>{t.audit.analyzing}</div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  // RESULTS
  if(phase==="results"&&results){
    const modName=lang==="es"?MOD_META[selectedMod]?.nameEs:MOD_META[selectedMod]?.nameEn;
    const auditDate=new Date().toLocaleDateString("es-MX",{day:"2-digit",month:"long",year:"numeric"});
    const sections=[...new Set(results.evaluations.map(e=>e.section))];
    return(
      <div style={S.page}>
        {/* Report Header */}
        <div style={{...S.card,marginBottom:20,background:C.blue,color:C.white,borderRadius:12}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:16}}>
            <div>
              <div style={{fontFamily:"'DM Serif Display',Georgia,serif",fontSize:20,color:C.white,marginBottom:4}}>IAuditor</div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.6)",letterSpacing:"0.5px"}}>PRIMUS GFS 4.0 · AUDITORÍA INTERNA DIGITAL</div>
            </div>
            <div style={{textAlign:"right"}}>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.7)"}}>Primus GFS v4.0</div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.6)",marginTop:2}}>{t.poweredBy}</div>
            </div>
          </div>
          <div style={{background:"rgba(255,255,255,0.12)",borderRadius:8,padding:"12px 16px",marginBottom:12}}>
            <div style={{fontSize:13,fontWeight:700,color:C.white,marginBottom:8}}>{t.results.title.toUpperCase()}</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:5,fontSize:12}}>
              {[
                [lang==="es"?"Organización:":"Organization:", MOCK_CO.name],
                [lang==="es"?"Operación:":"Operation:", operation.name],
                [lang==="es"?"Tipo:":"Type:", T[lang].ops.types[operation.type]],
                [lang==="es"?"Ubicación:":"Location:", operation.type==="harvest"?operation.region:`${operation.city}, ${operation.state}`],
                [lang==="es"?"Módulo auditado:":"Audited module:", `${selectedMod} — ${modName}`],
                [lang==="es"?"Fecha:":"Date:", auditDate],
                [lang==="es"?"Cultivos:":"Crops:", operation.crops.join(", ")],
                [lang==="es"?"Tipo de auditoría:":"Audit type:", lang==="es"?"Auditoría Interna Digital IA":"AI Digital Internal Audit"],
              ].map(([k,v],i)=>(
                <div key={i}><span style={{color:"rgba(255,255,255,0.6)"}}>{k} </span><span style={{color:C.white,fontWeight:500}}>{v}</span></div>
              ))}
            </div>
          </div>
        </div>

        {/* Scoring Summary Table */}
        <div style={{...S.card,marginBottom:20}}>
          <div style={S.cardTitle}>AUDIT SCORING SUMMARY</div>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
            <thead>
              <tr style={{background:C.blue,color:C.white}}>
                {[lang==="es"?"Módulo":"Module",lang==="es"?"Puntos obtenidos":"Points scored",lang==="es"?"Puntos posibles":"Possible points","% Score"].map(h=>(
                  <th key={h} style={{padding:"8px 12px",textAlign:h===lang==="es"?"Módulo":"Module"?"left":"center",fontWeight:500}}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr style={{background:C.gray100}}>
                <td style={{padding:"10px 12px",fontWeight:500}}>{selectedMod} — {modName}</td>
                <td style={{padding:"10px 12px",textAlign:"center",fontWeight:700,color:sColor(results.summary.moduleScore)}}>{results.summary.pointsScored}</td>
                <td style={{padding:"10px 12px",textAlign:"center"}}>{results.summary.possiblePoints}</td>
                <td style={{padding:"10px 12px",textAlign:"center"}}>
                  <span style={{background:sBg(results.summary.moduleScore),color:sColor(results.summary.moduleScore),fontWeight:700,padding:"3px 12px",borderRadius:20}}>{results.summary.moduleScore}%</span>
                </td>
              </tr>
              <tr style={{borderTop:`2px solid ${C.gray200}`,fontWeight:700}}>
                <td style={{padding:"10px 12px"}}>TOTAL</td>
                <td style={{padding:"10px 12px",textAlign:"center",color:sColor(results.summary.moduleScore)}}>{results.summary.pointsScored}</td>
                <td style={{padding:"10px 12px",textAlign:"center"}}>{results.summary.possiblePoints}</td>
                <td style={{padding:"10px 12px",textAlign:"center"}}>
                  <span style={{background:sBg(results.summary.moduleScore),color:sColor(results.summary.moduleScore),fontWeight:700,padding:"3px 12px",borderRadius:20}}>{results.summary.moduleScore}%</span>
                </td>
              </tr>
            </tbody>
          </table>
          {results.summary.autoFailTriggered&&<div style={{marginTop:10,padding:"8px 14px",background:C.redPale,borderRadius:8,fontSize:12,color:C.red,fontWeight:600}}>⚠ {lang==="es"?"FALLA AUTOMÁTICA detectada en una o más preguntas críticas — Score del módulo = 0%":"AUTOMATIC FAILURE detected in one or more critical questions — Module score = 0%"}</div>}
          <div style={{marginTop:12,display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
            {["TOTAL_COMPLIANCE","MINOR_DEFICIENCY","MAJOR_DEFICIENCY","NON_CONFORMANCE"].map(s=>{
              const si=statusInfo[s];const cnt=results.evaluations.filter(e=>e.status===s).length;
              return<div key={s} style={{...S.metric,background:si.bg}}><div style={{...S.metricNum,fontSize:22,color:si.c}}>{cnt}</div><div style={{...S.metricLabel,fontSize:10}}>{si.l}</div></div>;
            })}
          </div>
        </div>

        {/* Strengths & Risks */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
          <div style={{...S.card,borderLeft:`3px solid ${C.sage}`,borderRadius:"0 12px 12px 0"}}>
            <div style={S.cardTitle}>{t.results.strengths}</div>
            {results.summary.strengths.map((s,i)=><div key={i} style={{fontSize:13,color:C.gray600,padding:"5px 0",borderBottom:i<results.summary.strengths.length-1?`1px solid ${C.gray200}`:"none",display:"flex",gap:8,lineHeight:1.5}}><span style={{color:C.sage,flexShrink:0}}>✓</span>{s}</div>)}
          </div>
          <div style={{...S.card,borderLeft:`3px solid ${C.red}`,borderRadius:"0 12px 12px 0"}}>
            <div style={S.cardTitle}>{t.results.risks}</div>
            {results.summary.risks.map((r,i)=><div key={i} style={{fontSize:13,color:C.gray600,padding:"5px 0",borderBottom:i<results.summary.risks.length-1?`1px solid ${C.gray200}`:"none",display:"flex",gap:8,lineHeight:1.5}}><span style={{color:C.red,flexShrink:0}}>⚠</span>{r}</div>)}
          </div>
        </div>

        {/* Conclusion */}
        <div style={{...S.card,background:C.creamDark,marginBottom:20}}>
          <div style={S.cardTitle}>{t.results.conclusion}</div>
          <div style={{fontSize:13,color:C.gray600,lineHeight:1.75}}>{results.summary.conclusion}</div>
        </div>

        {/* Per-question detail grouped by section */}
        {sections.map(section=>(
          <div key={section} style={{marginBottom:16}}>
            <div style={{background:C.blue,color:C.white,padding:"8px 16px",borderRadius:"8px 8px 0 0",fontSize:12,fontWeight:600,letterSpacing:"0.3px"}}>{section}</div>
            {results.evaluations.filter(e=>e.section===section).map((ev,i,arr)=>{
              const q=questions.find(q=>q.id===ev.id);
              const qd=q?.[lang]||q?.es;
              const si=statusInfo[ev.status]||statusInfo.NA;
              const needsCA=["MINOR_DEFICIENCY","MAJOR_DEFICIENCY","NON_CONFORMANCE"].includes(ev.status);
              return(
                <div key={ev.id} style={{background:C.white,border:`1px solid ${C.gray200}`,borderTop:"none",padding:"14px 16px",borderRadius:i===arr.length-1?"0 0 8px 8px":"0"}}>
                  <div style={{display:"grid",gridTemplateColumns:"auto 1fr auto",gap:12,alignItems:"start",marginBottom:8}}>
                    <span style={{fontWeight:700,fontSize:11,color:C.sage,minWidth:55}}>{ev.id}</span>
                    <div style={{fontSize:13,color:C.gray800,lineHeight:1.6}}>
                      {q?.af&&<span style={{fontSize:10,fontWeight:600,color:C.red,background:C.redPale,padding:"1px 6px",borderRadius:3,marginRight:6}}>AUTO-FAIL</span>}
                      {q?.inf&&<span style={{fontSize:10,color:C.gray400,background:C.gray100,padding:"1px 6px",borderRadius:3,marginRight:6}}>INFO</span>}
                      {qd?.q}
                    </div>
                    <div style={{textAlign:"right",flexShrink:0}}>
                      <span style={{background:si.bg,color:si.c,fontSize:11,fontWeight:600,padding:"3px 10px",borderRadius:20,whiteSpace:"nowrap"}}>{si.l}</span>
                    </div>
                  </div>
                  <div style={{paddingLeft:67,display:"grid",gridTemplateColumns:"1fr auto auto",gap:16,fontSize:12,color:C.gray400,marginBottom:6}}>
                    <div/>
                    <div><span style={{fontWeight:500}}>{t.results.possible}:</span> {ev.possiblePoints}</div>
                    <div><span style={{fontWeight:500}}>{t.results.scored}:</span> <span style={{fontWeight:700,color:si.c}}>{ev.pointsScored}</span></div>
                  </div>
                  <div style={{paddingLeft:67}}>
                    <div style={{fontSize:11,fontWeight:600,color:C.gray600,marginBottom:4}}>{t.results.auditorComments}:</div>
                    <div style={{fontSize:12,color:C.gray600,lineHeight:1.65,marginBottom:needsCA?10:0}}>{ev.auditorComments}</div>
                    {needsCA&&(
                      <div style={{padding:"10px 14px",background:C.amberPale,borderRadius:8,marginTop:8}}>
                        <div style={{fontSize:11,fontWeight:600,color:C.amber,marginBottom:6}}>{t.results.correctiveAction}</div>
                        {ca[ev.id]?<div style={{fontSize:12,color:C.sage}}>✓ {t.results.caCompleted}</div>:
                        <button style={{...S.btn("sm"),borderColor:C.amber,color:C.amber}} onClick={()=>setCa(p=>({...p,[ev.id]:true}))}>{t.results.uploadCA}</button>}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        {/* Footer */}
        <div style={{marginTop:20,padding:"14px 20px",background:C.gray100,borderRadius:10,display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10}}>
          <div style={{fontSize:11,color:C.gray400}}>{t.poweredBy}</div>
          <div style={{display:"flex",gap:10}}>
            <button style={S.btn()} onClick={()=>setPhase("select")}>{t.results.newAudit}</button>
            <button style={S.btn("primary")} onClick={()=>window.print()}>{t.results.downloadPDF}</button>
          </div>
        </div>
      </div>
    );
  }

  // QUIZ SCREEN
  if(!q)return null;
  return(
    <div style={S.page}>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:16}}>
        <button style={{...S.btn(),padding:"6px 12px"}} onClick={()=>setPhase("select")}>← {t.back}</button>
        <div>
          <div style={S.pageTitle}>{selectedMod} · {operation.name}</div>
          <div style={{fontSize:12,color:C.gray400}}>{t.audit.section}: {qd?.sEs||q.sEs} · {lang==="es"?"Pregunta":"Question"} {cur+1} {t.audit.of} {questions.length}</div>
        </div>
      </div>
      <div style={{height:5,background:C.gray200,borderRadius:3,marginBottom:20,overflow:"hidden"}}>
        <div style={{width:`${pct}%`,height:"100%",background:C.forest,borderRadius:3,transition:"width 0.3s"}}/>
      </div>
      <div style={S.card}>
        <div style={{display:"flex",gap:8,marginBottom:10,alignItems:"center",flexWrap:"wrap"}}>
          <span style={{background:C.creamDark,color:C.sage,fontSize:11,fontWeight:700,padding:"3px 8px",borderRadius:4}}>{q.id}</span>
          <span style={{fontSize:11,color:C.gray400}}>{q.sEs}</span>
          {q.af&&<span style={{background:C.redPale,color:C.red,fontSize:10,fontWeight:600,padding:"3px 8px",borderRadius:4}}>{t.audit.autoFail}</span>}
          {q.inf&&<span style={{background:C.gray100,color:C.gray400,fontSize:10,padding:"3px 8px",borderRadius:4}}>{t.audit.infoOnly}</span>}
          {!q.inf&&q.pts>0&&<span style={{marginLeft:"auto",fontSize:11,color:C.gray400}}>{q.pts} pts</span>}
        </div>
        <div style={{fontSize:15,color:C.forestDark,lineHeight:1.7,marginBottom:14,fontWeight:500}}>{qd?.q}</div>
        <div style={{padding:"10px 14px",background:C.creamDark,borderRadius:8,marginBottom:18}}>
          <div style={{fontSize:10,fontWeight:700,color:C.sage,letterSpacing:"0.5px",textTransform:"uppercase",marginBottom:5}}>{t.audit.criterion}</div>
          <div style={{fontSize:12,color:C.gray600,lineHeight:1.75}}>{qd?.e}</div>
        </div>
        <EvidenceUploader key={cur} onEvidenceRead={(content,name)=>{setPdf(content,name);setFeedbacks(p=>{const f=[...p];f[cur]=null;return f;});}} lang={lang}/>
        <label style={S.label}>{t.audit.answer}</label>
        <textarea style={S.textarea} value={answers[cur]?.text||""} onChange={e=>{setA("text",e.target.value);if(feedbacks[cur])setFeedbacks(p=>{const f=[...p];f[cur]=null;return f;});}}
          placeholder={lang==="es"?"Describe lo que existe actualmente en tu operación: nombre del documento/procedimiento, fecha de actualización, responsable, estado de implementación, evidencia disponible...":"Describe what currently exists in your operation: document/procedure name, update date, responsible person, implementation status, available evidence..."}/>
        {feedbacks[cur]&&!evaluatingQ&&(
          <div style={{background:statusInfo[feedbacks[cur].status]?.bg||C.gray100,border:`1.5px solid ${statusInfo[feedbacks[cur].status]?.c||C.gray400}`,borderRadius:10,padding:"14px 16px",marginTop:14}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6}}>
              <div style={{fontWeight:700,color:statusInfo[feedbacks[cur].status]?.c||C.gray400,fontSize:14}}>
                {t.audit.feedbackTitle[feedbacks[cur].status]||feedbacks[cur].status}
              </div>
              {feedbacks[cur].isFallback&&<div style={{fontSize:10,background:"#FFF3CD",color:"#856404",border:"1px solid #FFEEBA",borderRadius:4,padding:"2px 7px",fontWeight:600}}>
                {lang==="es"?"⚠ Sin análisis IA — re-evaluar":"⚠ No AI analysis — re-evaluate"}
              </div>}
            </div>
            <div style={{fontSize:13,color:C.gray600,lineHeight:1.75}}>{feedbacks[cur].auditorComments}</div>
            {!q.inf&&q.pts>0&&<div style={{fontSize:11,color:C.gray400,marginTop:8,fontWeight:500}}>{feedbacks[cur].pointsScored} / {q.pts} pts</div>}
          </div>
        )}
      </div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:8}}>
        <button style={{background:"none",border:"none",fontSize:12,color:C.gray400,cursor:"pointer"}} onClick={skip}>{t.audit.skip}</button>
        {!feedbacks[cur]?(
          <button style={{...S.btn("primary"),opacity:evaluatingQ?0.65:1}} onClick={evaluateQuestion} disabled={evaluatingQ}>
            {evaluatingQ?"⏳ "+t.audit.analyzingQ:"🔍 "+t.audit.analyzeEvidence}
          </button>
        ):(
          <button style={S.btn("primary")} onClick={next}>{cur<questions.length-1?t.audit.nextQ:t.audit.finish} →</button>
        )}
      </div>
    </div>
  );
}

function CompanyProfile({expires,lang,uid,company,onSaved}){
  const t=T[lang];
  const blank={name:"",legal:"",rfc:"",address:"",city:"",state:"",contact:""};
  const [data,setData]=useState(company||blank);
  const [saved,setSaved]=useState(false);
  const [saving,setSaving]=useState(false);
  useEffect(()=>{if(company)setData(company);},[company]);
  const save=async()=>{
    setSaving(true);
    try{
      if(uid){await updateCompanyProfile(uid,data);if(onSaved)onSaved({...data});}
    }catch(e){console.error(e);}
    setSaving(false);setSaved(true);setTimeout(()=>setSaved(false),2500);
  };
  const days=daysUntil(expires);
  const membStatus=!expires?"inactive":days<0?"expired":days<=21?"expiringSoon":"active";
  return(
    <div style={S.page}>
      <div style={S.pageTitle}>{t.company.title}</div>
      <div style={S.card}>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          {[{k:"name",l:t.company.name,full:true},{k:"legal",l:t.company.legal,full:true},{k:"rfc",l:t.company.rfc},{k:"address",l:t.company.address},{k:"city",l:t.company.city},{k:"state",l:t.company.state},{k:"contact",l:t.company.contact,full:true}].map(f=>(
            <div key={f.k} style={{gridColumn:f.full?"1/-1":undefined}}>
              <label style={S.label}>{f.l}</label>
              <input style={S.input} value={data[f.k]} onChange={e=>setData(p=>({...p,[f.k]:e.target.value}))}/>
            </div>
          ))}
        </div>
        <div style={{marginTop:20,display:"flex",alignItems:"center",gap:12}}>
          <button style={{...S.btn("primary"),opacity:saving?0.6:1}} onClick={save} disabled={saving}>{saving?(lang==="es"?"Guardando...":"Saving..."):t.company.save}</button>
          {saved&&<span style={{fontSize:13,color:C.sage}}>✓ {t.saved}</span>}
        </div>
      </div>
      <div style={{...S.card,borderLeft:`3px solid ${S.badge(membStatus).color}`,borderRadius:"0 12px 12px 0",background:S.badge(membStatus).background}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10}}>
          <div>
            <div style={{fontSize:14,fontWeight:600,color:S.badge(membStatus).color,marginBottom:4}}>
              {membStatus==="active"||membStatus==="expiringSoon"?t.company.membActive:t.company.membInactive}
            </div>
            {expires&&days>=0&&<div style={{fontSize:12,color:C.gray600}}>{t.company.membExpires} {fmtDate(expires)}{days<=21&&` (${lang==="es"?`${days} días restantes`:`${days} days remaining`})`}</div>}
            {(!expires||days<0)&&<div style={{fontSize:12,color:C.gray600}}>{t.company.membContact}</div>}
          </div>
          <div style={{fontSize:10,color:C.gray400}}>{t.poweredBy}</div>
        </div>
      </div>
    </div>
  );
}

function AdminPanel({lang}){
  const t=T[lang];
  const [clients,setClients]=useState(MOCK_CLIENTS);
  const activate=(id,mode)=>{
    setClients(p=>p.map(c=>{
      if(c.id!==id)return c;
      const base=mode==="renew"&&c.expires?new Date(c.expires):new Date();
      return{...c,status:"active",expires:new Date(base.getTime()+365*86400000).toISOString().split("T")[0]};
    }));
  };
  const soon=c=>{const d=daysUntil(c.expires);return c.status==="active"&&d!==null&&d>=0&&d<=21;};
  return(
    <div style={S.page}>
      <div style={S.pageTitle}>{t.admin.title}</div>
      <div style={S.pageSub}>Soluciones IA-ICL</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:24}}>
        {[[t.admin.clients,clients.length,C.forest],[t.admin.active,clients.filter(c=>c.status==="active").length,C.sage],[t.admin.expiringSoon,clients.filter(soon).length,C.amber],[lang==="es"?"Sin activar":"Not active",clients.filter(c=>c.status!=="active").length,C.red]].map(([l,v,col],i)=>(
          <div key={i} style={S.metric}><div style={{...S.metricNum,color:col}}>{v}</div><div style={S.metricLabel}>{l}</div></div>
        ))}
      </div>
      {clients.map(c=>{
        const isSoon=soon(c);const days=daysUntil(c.expires);
        return(
          <div key={c.id} style={{...S.card,marginBottom:10,display:"flex",alignItems:"center",gap:16,borderLeft:isSoon?`3px solid ${C.amber}`:""}}>
            <div style={{width:40,height:40,borderRadius:"50%",background:C.creamDark,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:700,color:C.forest,flexShrink:0}}>{c.name.charAt(0)}</div>
            <div style={{flex:1}}>
              <div style={{fontSize:14,fontWeight:600,color:C.forestDark,marginBottom:3}}>{c.name}</div>
              <div style={{fontSize:12,color:C.gray400}}>{c.email}</div>
              <div style={{fontSize:11,color:C.gray400,marginTop:4}}>
                {t.admin.lastActivity}: {fmtDate(c.lastActivity)} · {t.admin.totalAudits}: {c.audits}
                {c.expires&&` · ${t.admin.expires}: ${fmtDate(c.expires)}`}
                {isSoon&&<span style={{color:C.amber,fontWeight:600}}> ⚠ {lang==="es"?`${days} días`:`${days} days`}</span>}
              </div>
            </div>
            <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:8}}>
              <span style={S.badge(isSoon?"expiringSoon":c.status)}>{isSoon?t.admin.expiringSoon:t.admin[c.status]}</span>
              {c.status!=="active"&&<button style={S.btn("amber")} onClick={()=>activate(c.id,"activate")}>{t.admin.activate}</button>}
              {isSoon&&<button style={S.btn("primary")} onClick={()=>activate(c.id,"renew")}>{t.admin.renew}</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── MAIN APP ──────────────────────────────────────────────────────────────
export default function IAuditorApp(){
  const [lang,setLang]=useState("es");
  const [user,setUser]=useState(null);
  const [authLoading,setAuthLoading]=useState(true);
  const [view,setView]=useState("dashboard");
  const [ops,setOps]=useState([]);
  const [company,setCompany]=useState(null);
  const [activeAudit,setActiveAudit]=useState(null);
  const t=T[lang];

  useEffect(()=>{
    const unsub=onAuthStateChanged(auth,async fbUser=>{
      if(fbUser){
        setUser({uid:fbUser.uid,name:fbUser.displayName||fbUser.email,email:fbUser.email,photo:fbUser.photoURL});
      }else{
        setUser(null);setOps([]);setCompany(null);
      }
      setAuthLoading(false);
      if(typeof window.__hideLoader==="function")window.__hideLoader();
    });
    return unsub;
  },[]);

  useEffect(()=>{
    if(!user?.uid)return;
    getUserOperations(user.uid).then(setOps).catch(()=>{});
    getCompanyProfile(user.uid).then(c=>{if(c)setCompany(c);}).catch(()=>{});
  },[user]);

  const refreshOps=()=>{if(user?.uid)getUserOperations(user.uid).then(setOps).catch(()=>{});};
  const handleSignOut=async()=>{await signOut(auth).catch(()=>{});setUser(null);};

  const expires=company?.subscription?.expires||null;
  const isAdmin=ADMIN_EMAILS.includes(user?.email);
  const avatar=(user?.name||user?.email||"?").charAt(0).toUpperCase();

  if(authLoading)return null;
  if(!user)return<LoginPage lang={lang} setLang={setLang}/>;

  const nav=[
    {key:"dashboard",icon:"📊",label:t.nav.dashboard},
    {key:"operations",icon:"🗺️",label:t.nav.operations},
    {key:"profile",icon:"🏢",label:t.nav.profile},
    ...(isAdmin?[{key:"admin",icon:"⚙️",label:t.nav.admin}]:[]),
  ];
  const goTo=v=>{setView(v);setActiveAudit(null);};
  return(
    <div style={{...S.app,display:"flex"}}>
      <div style={S.sidebar}>
        <div style={{padding:"24px 20px 16px",borderBottom:`1px solid ${C.sageMid}`}}>
          <div style={{fontFamily:"'DM Serif Display',Georgia,serif",fontSize:24,color:C.cream,letterSpacing:"-0.5px",marginBottom:2}}>IAuditor</div>
          <div style={{fontSize:10,color:C.mint,letterSpacing:"0.5px",textTransform:"uppercase"}}>Primus GFS 4.0</div>
        </div>
        <nav style={{flex:1,paddingTop:12}}>
          {nav.map(item=>(
            <div key={item.key} style={S.navItem(view===item.key&&!activeAudit)} onClick={()=>goTo(item.key)}>
              <span style={{fontSize:16}}>{item.icon}</span><span>{item.label}</span>
            </div>
          ))}
        </nav>
        <div style={{padding:"16px 20px",borderTop:`1px solid ${C.sageMid}`}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
            {user.photo
              ?<img src={user.photo} style={{width:32,height:32,borderRadius:"50%",objectFit:"cover"}} alt=""/>
              :<div style={{width:32,height:32,borderRadius:"50%",background:C.sageMid,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700,color:C.cream}}>{avatar}</div>}
            <div><div style={{fontSize:12,fontWeight:500,color:C.cream}}>{(user.name||"").split(" ")[0]}</div><div style={{fontSize:10,color:C.mint}}>{user.email}</div></div>
          </div>
          <button onClick={()=>setLang(lang==="es"?"en":"es")} style={{width:"100%",background:"none",border:`1px solid ${C.sageMid}`,borderRadius:6,padding:"5px 0",color:C.mint,fontSize:11,cursor:"pointer",marginBottom:6,fontFamily:"inherit"}}>{t.lang}</button>
          <button onClick={handleSignOut} style={{width:"100%",background:"none",border:"none",color:C.mint,fontSize:11,cursor:"pointer"}}>{lang==="es"?"Cerrar sesión":"Sign out"}</button>
        </div>
      </div>
      <div style={S.main}>
        <div style={S.topbar}>
          <div>
            <div style={{fontSize:13,fontWeight:500,color:C.forestDark}}>{company?.name||user?.name||""}</div>
            <div style={{fontSize:11,color:C.gray400}}>Primus GFS 4.0 · {lang==="es"?"Auditoría interna digital":"Digital internal audit"}</div>
          </div>
          <div style={{fontSize:11,color:C.gray400}}>{t.poweredBy}</div>
        </div>
        {activeAudit
          ?<AuditFlow operation={activeAudit} lang={lang} user={user}
              onBack={()=>{setActiveAudit(null);setView("operations");}}
              onAuditComplete={refreshOps}/>
          :view==="dashboard"?<Dashboard operations={ops} expires={expires} lang={lang} company={company}/>
          :view==="operations"?<Operations operations={ops} onOperationAdded={refreshOps} user={user} lang={lang} onStartAudit={op=>{setActiveAudit(op);setView("audit");}}/>
          :view==="profile"?<CompanyProfile expires={expires} lang={lang} uid={user.uid} company={company} onSaved={c=>{setCompany(c);}}/>
          :view==="admin"&&isAdmin?<AdminPanel lang={lang}/>
          :null}
      </div>
    </div>
  );
}
