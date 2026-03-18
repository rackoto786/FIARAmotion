import React from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Calendar,
    MapPin,
    Car,
    User,
    Clock,
    FileText,
    ArrowRight,
    Hash,
    Zap,
    Pencil,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

interface MissionDetailDialogProps {
    isOpen: boolean;
    onClose: () => void;
    mission: any | null;
    vehicles: any[];
    drivers: any[];
    onEdit?: (mission: any) => void;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
    acceptee: { label: 'Acceptée', color: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/40' },
    en_attente: { label: 'En attente', color: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-100 dark:bg-amber-900/40' },
    rejetee: { label: 'Rejetée', color: 'text-rose-700 dark:text-rose-400', bg: 'bg-rose-100 dark:bg-rose-900/40' },
    cloturee: { label: 'Clôturée', color: 'text-slate-700 dark:text-slate-400', bg: 'bg-slate-100 dark:bg-slate-900/40' },
    planifie: { label: 'Planifiée', color: 'text-blue-700 dark:text-blue-400', bg: 'bg-blue-100 dark:bg-blue-900/40' },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
    Critique: { label: 'Critique', color: 'text-red-600 bg-red-100 dark:bg-red-900/30' },
    Haute: { label: 'Haute', color: 'text-orange-600 bg-orange-100 dark:bg-orange-900/30' },
    Moyenne: { label: 'Moyenne', color: 'text-amber-600 bg-amber-100 dark:bg-amber-900/30' },
    Basse: { label: 'Basse', color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30' },
    Faible: { label: 'Faible', color: 'text-slate-500 bg-slate-100 dark:bg-slate-900/30' },
};

const TYPE_LABELS: Record<string, string> = {
    bibliotheque_mobile: 'Bibliothèque mobile',
    edp: 'EDP',
    ort: 'ORT',
    dvp: 'DVP',
    visite_stagiaire: 'Visite stagiaire',
    visite_personne_ressource: 'Visite personne ressource',
    achat: 'Achat',
    visiteur: 'Visiteur',
    maintenance: 'Maintenance',
    mission: 'Mission',
    autre: 'Autre type de mission',
};

function formatDateTime(isoString: string) {
    try {
        return format(parseISO(isoString), "EEE d MMM yyyy 'à' HH:mm", { locale: fr });
    } catch {
        return isoString;
    }
}

export const MissionDetailDialog: React.FC<MissionDetailDialogProps> = ({
    isOpen,
    onClose,
    mission,
    vehicles,
    drivers,
    onEdit,
}) => {
    if (!mission) return null;

    const vehicle = vehicles.find((v: any) => v.id === mission.vehiculeId);
    const driver = drivers.find((d: any) => d.id === mission.conducteurId);

    const statusKey = mission.status?.toLowerCase() ?? 'en_attente';
    const statusInfo = STATUS_CONFIG[statusKey] ?? STATUS_CONFIG['en_attente'];
    const prioriteInfo = PRIORITY_CONFIG[mission.priorite_label ?? mission.priorite] ?? null;

    // Build destinations list
    const destinations: string[] = mission.trajet
        ? mission.trajet.split(' --> ').filter(Boolean)
        : mission.lieuDestination
            ? [mission.lieuDestination]
            : [];

    const GENERIC_TITLES = ['autre', 'mission', 'autre type de mission'];
    const cleanTitle = (s?: string) =>
        s && !GENERIC_TITLES.includes(s.trim().toLowerCase()) ? s.trim() : '';

    const displayTitle =
        cleanTitle(mission.titre) ||
        cleanTitle(mission.description) ||
        TYPE_LABELS[mission.type] ||
        mission.type ||
        'Mission sans titre';

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto custom-scrollbar p-0 bg-slate-50 dark:bg-zinc-950 border-none">
                <DialogHeader className="p-6 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 sticky top-0 z-10">
                    <DialogTitle className="text-lg font-bold">Détails de la mission</DialogTitle>
                </DialogHeader>

                <div className="p-6 space-y-6">
                    {/* Mission Identity */}
                    <div className="flex flex-col items-center text-center space-y-3">
                        <div className="h-16 w-16 rounded-2xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center shadow">
                            <FileText className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div>
                            <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white leading-snug">
                                {displayTitle}
                            </h2>
                            {mission.numeroOm && (
                                <p className="text-xs font-mono text-slate-400 mt-1 uppercase tracking-widest">
                                    OM : {mission.numeroOm}
                                </p>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-2 justify-center">
                            <Badge className={cn('px-3 py-1 border-none text-xs font-semibold', statusInfo.bg, statusInfo.color)}>
                                {statusInfo.label}
                            </Badge>
                            {prioriteInfo && (
                                <Badge className={cn('px-3 py-1 border-none text-xs font-semibold', prioriteInfo.color)}>
                                    {prioriteInfo.label}
                                </Badge>
                            )}
                            <Badge variant="outline" className="px-3 py-1 text-xs">
                                {TYPE_LABELS[mission.type] ?? mission.type}
                            </Badge>
                        </div>
                    </div>

                    {/* Dates & Route */}
                    <div className="grid grid-cols-1 gap-4">
                        <Card className="border-none shadow-sm bg-white dark:bg-zinc-900/60">
                            <CardContent className="p-4 space-y-4">
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500 flex-shrink-0">
                                        <Clock className="h-4 w-4" />
                                    </div>
                                    <div className="space-y-0.5 text-left">
                                        <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Début</p>
                                        <p className="text-sm font-bold capitalize">{formatDateTime(mission.dateDebut)}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-slate-100 dark:bg-zinc-800 rounded-lg text-slate-500 flex-shrink-0">
                                        <Calendar className="h-4 w-4" />
                                    </div>
                                    <div className="space-y-0.5 text-left">
                                        <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Fin</p>
                                        <p className="text-sm font-bold capitalize">{formatDateTime(mission.dateFin)}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border-none shadow-sm bg-white dark:bg-zinc-900/60 text-left">
                            <CardContent className="p-4 space-y-3">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-teal-100 dark:bg-teal-900/30 rounded-lg text-teal-600 flex-shrink-0">
                                        <MapPin className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">Départ</p>
                                        <p className="text-sm font-bold">{mission.lieuDepart || 'CAMPUS'}</p>
                                    </div>
                                </div>
                                {destinations.map((dest: string, i: number) => (
                                    <div key={i} className="flex items-center gap-3 pl-4 border-l-2 border-slate-100 dark:border-zinc-800 ml-4">
                                        <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg text-blue-600 flex-shrink-0">
                                            <MapPin className="h-4 w-4" />
                                        </div>
                                        <div>
                                            <p className="text-[10px] uppercase font-black tracking-widest text-slate-400">
                                                {destinations.length > 1 ? `Destination ${i + 1}` : 'Destination'}
                                            </p>
                                            <p className="text-sm font-bold">{dest}</p>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Resources */}
                    <div className="grid grid-cols-2 gap-4">
                        <Card className="border-none shadow-sm bg-white dark:bg-zinc-900/60 text-left">
                            <CardContent className="p-4">
                                <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mb-2">Véhicule</p>
                                {vehicle ? (
                                    <div className="flex items-center gap-2">
                                        <Car className="h-4 w-4 text-slate-400" />
                                        <span className="text-sm font-bold">{vehicle.immatriculation}</span>
                                    </div>
                                ) : <span className="text-sm text-slate-400 italic">Non assigné</span>}
                            </CardContent>
                        </Card>
                        <Card className="border-none shadow-sm bg-white dark:bg-zinc-900/60 text-left">
                            <CardContent className="p-4">
                                <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mb-2">Chauffeur</p>
                                {driver ? (
                                    <div className="flex items-center gap-2">
                                        <User className="h-4 w-4 text-slate-400" />
                                        <span className="text-sm font-bold">{driver.prenom} {driver.nom}</span>
                                    </div>
                                ) : <span className="text-sm text-slate-400 italic">Non assigné</span>}
                            </CardContent>
                        </Card>
                    </div>

                    {onEdit && (
                        <Button
                            className="w-full h-11 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold rounded-xl"
                            onClick={() => {
                                onEdit(mission);
                                onClose();
                            }}
                        >
                            <Pencil className="mr-2 h-4 w-4" />
                            Modifier la réservation
                        </Button>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};
