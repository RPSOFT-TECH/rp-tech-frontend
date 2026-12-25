export type {
  ConfigCorreo,
  GuardarCorreo,
  PruebaCorreo,
  Caso,
  CasoLista,
  Catalogo,
  CatalogosActivos,
  Ciudad,
  Cliente,
  CondicionPago,
  Contacto,
  Empresa,
  Equipo,
  EquipoVista,
  EstadoCaso,
  EstadoDelCaso,
  HistorialPrioridad,
  Prioridad,
  MiServicio,
  Perfil,
  PermisosConsulta,
  ReporteLista,
  Resultado,
  RolCodigo,
  Sede,
  SugerenciaModo,
  TecnicoLista,
  VisitaAgenda,
} from '../datos-simulados/types';
export { CONDICIONES_PAGO } from '../datos-simulados/types';
export type { CasoDetalle } from '../datos-simulados/tipos-vista';

export { hoyLima, sumarDias } from '../datos-simulados/fecha';
export type { SesionUsuario } from './sesion';
export {
  guardarSesion,
  leerSesionEstable,
  login,
  logout,
  obtenerUsuarioActual,
  refrescarSesion,
  limpiarSesion,
  suscribirSesion,
  cambiarClave,
  LARGO_MINIMO_CLAVE,
} from './sesion';
export {
  buscar_clientes,
  casos_lista,
  obtener_caso_detalle,
  mis_servicios,
  obtener_catalogos,
  obtener_contactos,
  obtener_equipos,
  obtener_sedes,
  reportes_lista,
  tecnicos,
} from './vistas';
export type { FiltrosCasosLista } from './vistas';
export {
  crear_caso,
  cambiar_prioridad,
  cambiar_estado_caso,
  sugerir_modo_servicio,
  agenda_tecnico,
  asignar_motivo,
  programar_visita,
  reprogramar_visita,
  anular_caso,
  dentro_plazo_misma_falla,
  fue_tecnico_del_caso,
  poner_en_espera,
  editar_caso,
  reabrir_caso,
  registrar_posventa,
} from './casos';
export type { NuevoCasoInput } from './casos';
export {
  crear_cliente,
  crear_contacto,
  crear_equipo,
  crear_sede,
  ciudades,
  clientes_admin,
  eliminar_cliente,
  eliminar_contacto,
  eliminar_equipo,
  eliminar_sede,
  clientes_lista,
  ficha_cliente,
  guardar_cliente,
  guardar_contacto,
  guardar_equipo,
  guardar_sede,
} from './clientes';
export type { AltaCliente, AltaContacto, AltaEquipo, AltaSede, ClienteAdmin, ClienteLista, FichaCliente } from './clientes';
export {
  actualizar_desarrollo,
  actualizar_revision_inicial,
  agregar_adjunto,
  agregar_nota,
  agregar_repuesto,
  cerrar_reporte,
  enlace_pdf,
  faltantes_cierre,
  guardar_firmas,
  obtener_reporte,
  quitar_adjunto,
  quitar_repuesto,
  registrar_llegada,
  reportePdf,
  causas,
  guardar_causa_reporte,
} from './reportes';
export {
  actualizar_parametros,
  asignar_rol,
  correo_config,
  guardar_correo_config,
  probar_correo,
  quitar_correo_config,
  borrar_valor_catalogo,
  cambiar_activo_catalogo,
  CODIGOS_CATALOGO,
  crear_valor_catalogo,
  definir_permisos_consulta,
  empresa_actual,
  empresas_permisos,
  es_coordinador_de,
  es_superadmin,
  listar_catalogo,
  mover_catalogo,
  parametros_actuales,
  quitar_rol,
  cambiar_vigencia,
  renombrar_catalogo,
  roles_asignables,
  tiene_rol,
  usuarios,
  usuarios_admin,
  restablecer_clave,
  tvs_simon,
  vincular_tv,
  codigoTv,
} from './admin';
export type { AltaUsuario, CodigoCatalogo, EmpresaPermisos, EstadoRol, ItemCatalogo, RolUsuario, UsuarioAdmin } from './admin';

export {
  CAMPOS_EDITABLES,
  editar_historico,
  editar_historico_repuestos,
  firmar_escaneo,
  historico_detalle,
  historico_lista,
  historial_unificado,
  sugerir_vinculo,
  vincular_historico,
} from './historico';
export type {
  FiltrosHistorico,
  HistorialFila,
  CambiosHistorico,
  CampoEditable,
  EdicionHistorico,
  HistoricoDetalle,
  HistoricoLista,
  RepuestoHistorico,
  SugerenciaVinculo,
  TipoVinculo,
} from './historico';

import { reportePdf } from './reportes';
import { usuarios } from './admin';

export const funcionesServidor = {
  'reporte-pdf': reportePdf,
  usuarios,
};

export { cambiar_precio, inventario, movimientos_repuesto, mover_stock } from './inventario';
export type { ItemInventario, MovimientoStock, TipoMovimiento } from './inventario';
