import React, { useState, useEffect } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Mission } from '@/types';
import { Calendar, Clock } from 'lucide-react';

interface RescheduleMissionDialogProps {
    isOpen: boolean;
    onClose: () => void;
    mission: Mission | null;
    onReschedule: (id: string, newDateDebut: string, newDateFin: string) => void;
}

export const RescheduleMissionDialog: React.FC<RescheduleMissionDialogProps> = ({
    isOpen,
    onClose,
    mission,
    onReschedule,
}) => {
    const [dateDebut, setDateDebut] = useState('');
    const [dateFin, setDateFin] = useState('');

    useEffect(() => {
        if (mission) {
            setDateDebut(mission.dateDebut.slice(0, 16));
            setDateFin(mission.dateFin.slice(0, 16));
        }
    }, [mission]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (mission) {
            onReschedule(mission.id, dateDebut, dateFin);
            onClose();
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-primary">
                        <Calendar className="h-5 w-5" />
                        Reporter la mission
                    </DialogTitle>
                    <DialogDescription>
                        Modifier les dates et heures de la mission #{mission?.reference || mission?.id.slice(0, 8)}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 py-4">
                    <div className="grid grid-cols-1 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="reschedule-start" className="flex items-center gap-2">
                                <Clock className="h-4 w-4 text-muted-foreground" />
                                Nouveau Début
                            </Label>
                            <Input
                                id="reschedule-start"
                                type="datetime-local"
                                value={dateDebut}
                                onChange={(e) => setDateDebut(e.target.value)}
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="reschedule-end" className="flex items-center gap-2">
                                <Clock className="h-4 w-4 text-muted-foreground" />
                                Nouvelle Fin
                            </Label>
                            <Input
                                id="reschedule-end"
                                type="datetime-local"
                                value={dateFin}
                                onChange={(e) => setDateFin(e.target.value)}
                                required
                            />
                        </div>
                    </div>
                    <DialogFooter className="pt-4">
                        <Button type="button" variant="outline" onClick={onClose}>
                            Annuler
                        </Button>
                        <Button type="submit" className="bg-primary hover:bg-primary/90">
                            Reporter la mission
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};
