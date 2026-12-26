// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDictionary } from '@lvl/i18n';
import {
  NewProjectFileForm,
  isValidNewFilePath,
  normaliseNewFilePath,
} from '../../apps/web/src/components/NewProjectFileForm';
import { CreateProjectCard } from '../../apps/web/src/components/CreateProjectCard';
import type { ProjectCreationStatusResponse } from '../../apps/web/src/bridgeClient';

const fr = getDictionary('fr');
const en = getDictionary('en');

afterEach(() => cleanup());

describe('Nouveau fichier (workbench)', () => {
  it('normalises and checks the path like the bridge does', () => {
    expect(normaliseNewFilePath(' /MathlibDemo/MesTheoremes ')).toBe(
      'MathlibDemo/MesTheoremes.lean',
    );
    expect(isValidNewFilePath('MathlibDemo/MesTheoremes.lean')).toBe(true);
    for (const bad of ['../x.lean', '.x.lean', 'a b.lean', '1x.lean', 'a//b.lean']) {
      expect(isValidNewFilePath(bad)).toBe(false);
    }
  });

  it('says why nothing can be created in the demo or an unapproved project', () => {
    const onCreate = vi.fn();
    const { rerender } = render(
      <NewProjectFileForm
        t={fr}
        blocked="demo"
        hasMathlib={false}
        suggestedFolder={null}
        onCreate={onCreate}
      />,
    );
    expect(screen.getByText(fr.project.newFile.demo)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: fr.project.newFile.button })).toBeNull();
    rerender(
      <NewProjectFileForm
        t={fr}
        blocked="untrusted"
        hasMathlib={false}
        suggestedFolder={null}
        onCreate={onCreate}
      />,
    );
    expect(screen.getByText(fr.project.newFile.untrusted)).toBeInTheDocument();
  });

  it('suggests the folder, refuses a bad name, reports an existing file, then creates', async () => {
    const onCreate = vi.fn().mockResolvedValueOnce('exists').mockResolvedValueOnce(null);
    render(
      <NewProjectFileForm
        t={fr}
        blocked={null}
        hasMathlib
        suggestedFolder="MathlibDemo"
        onCreate={onCreate}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: fr.project.newFile.button }));
    const input = screen.getByLabelText(fr.project.newFile.label);
    expect(input).toHaveValue('MathlibDemo/');
    expect(screen.getByText(/import Mathlib/)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'MathlibDemo/mes notes' } });
    fireEvent.click(screen.getByRole('button', { name: fr.project.newFile.create }));
    expect(await screen.findByRole('alert')).toHaveTextContent(fr.project.newFile.invalid);
    expect(onCreate).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'MathlibDemo/MesTheoremes' } });
    fireEvent.click(screen.getByRole('button', { name: fr.project.newFile.create }));
    expect(await screen.findByRole('alert')).toHaveTextContent(fr.project.newFile.exists);
    expect(onCreate).toHaveBeenLastCalledWith('MathlibDemo/MesTheoremes.lean');

    fireEvent.click(screen.getByRole('button', { name: fr.project.newFile.create }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: fr.project.newFile.button })).toBeInTheDocument(),
    );
    expect(onCreate).toHaveBeenCalledTimes(2);
  });
});

const GIB = 1024 ** 3;
const idle: ProjectCreationStatusResponse = {
  workspaceRoot: '/home/u/.local/share/LeanVisualLab/workspace',
  freeBytes: 117 * GIB,
  mathlibProjectBytes: 8.1 * GIB,
  mathlibDownloadBytes: 0.54 * GIB,
  busy: false,
  name: null,
  share: { available: false, source: null, toolchain: null, mathlibRev: null },
  mathlib: 'none',
  errorCode: null,
  step: null,
  steps: [],
  lastOutput: null,
  createdPath: null,
  folderExists: false,
  error: null,
  cancelled: false,
};

describe('Créer un projet (home)', () => {
  it('asks the name and Mathlib, confirms the command, size and free space, then follows the job', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const running: ProjectCreationStatusResponse = {
      ...idle,
      busy: true,
      name: 'MesPreuves',
      mathlib: 'download',
      step: 'cache-get',
      steps: ['lake-new', 'cache-get', 'build'],
      lastOutput: 'Downloading 7520 files',
      folderExists: true,
    };
    const finished: ProjectCreationStatusResponse = {
      ...running,
      busy: false,
      step: null,
      lastOutput: null,
      createdPath: `${idle.workspaceRoot}/MesPreuves`,
    };
    const getStatus = vi
      .fn<() => Promise<ProjectCreationStatusResponse>>()
      .mockResolvedValueOnce(idle)
      .mockResolvedValueOnce(idle)
      .mockResolvedValue(finished);
    const create = vi.fn().mockResolvedValue(running);
    const onOpenProject = vi.fn();
    render(
      <CreateProjectCard
        t={fr}
        locale="fr"
        lakeInstalled
        getStatus={getStatus}
        create={create}
        cancel={vi.fn()}
        onOpenProject={onOpenProject}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: fr.projectCreation.open }));
    fireEvent.change(screen.getByLabelText(fr.projectCreation.nameLabel), {
      target: { value: 'mes-preuves' },
    });
    fireEvent.click(screen.getByRole('button', { name: fr.projectCreation.next }));
    expect(screen.getByRole('alert')).toHaveTextContent(fr.projectCreation.nameInvalid);

    fireEvent.change(screen.getByLabelText(fr.projectCreation.nameLabel), {
      target: { value: 'MesPreuves' },
    });
    fireEvent.click(screen.getByRole('button', { name: fr.projectCreation.next }));
    // Nothing starts before the confirmation, which shows what will happen.
    expect(create).not.toHaveBeenCalled();
    expect(screen.getByText('lake new MesPreuves math')).toBeInTheDocument();
    expect(screen.getByText(`${idle.workspaceRoot}/MesPreuves`)).toBeInTheDocument();
    expect(screen.getByText(/environ 0,5 Go d’archives compressées/)).toBeInTheDocument();
    expect(screen.getByText(/environ 8,1 Go une fois décompressé/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText(/Espace libre sur le disque : 117 Go/)).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole('button', { name: fr.projectCreation.start }));
    await waitFor(() => expect(create).toHaveBeenCalledWith('MesPreuves', 'download'));
    expect(await screen.findByText(/Création de « MesPreuves » en cours/)).toBeInTheDocument();
    const steps = document.querySelectorAll('[data-step]');
    expect([...steps].map((step) => step.getAttribute('data-state'))).toEqual([
      'done',
      'running',
      'waiting',
    ]);
    expect(screen.getByText('Downloading 7520 files')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });
    fireEvent.click(
      await screen.findByRole('button', { name: fr.projectCreation.openInWorkbench }),
    );
    expect(onOpenProject).toHaveBeenCalledWith(`${idle.workspaceRoot}/MesPreuves`);
    vi.useRealTimers();
  });

  it('says nothing downloads without Mathlib, and that a stopped job left a folder', async () => {
    const stopped: ProjectCreationStatusResponse = {
      ...idle,
      name: 'Seul',
      steps: ['lake-new'],
      cancelled: true,
      folderExists: true,
    };
    const create = vi.fn().mockResolvedValue(stopped);
    render(
      <CreateProjectCard
        t={en}
        locale="en"
        lakeInstalled
        getStatus={vi.fn().mockResolvedValue(idle)}
        create={create}
        cancel={vi.fn()}
        onOpenProject={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: en.projectCreation.open }));
    fireEvent.change(screen.getByLabelText(en.projectCreation.nameLabel), {
      target: { value: 'Seul' },
    });
    fireEvent.click(screen.getByLabelText(new RegExp(`^${en.projectCreation.withoutMathlib}`)));
    fireEvent.click(screen.getByRole('button', { name: en.projectCreation.next }));
    expect(screen.getByText('lake new Seul lib')).toBeInTheDocument();
    expect(screen.getByText(/Nothing is downloaded/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: en.projectCreation.start }));
    expect(await screen.findByText(en.projectCreation.cancelled)).toBeInTheDocument();
    expect(screen.getByText(/What was already created stays in/)).toBeInTheDocument();
  });

  it('is unavailable without Lake or without a workspace', async () => {
    render(
      <CreateProjectCard
        t={fr}
        locale="fr"
        lakeInstalled={false}
        getStatus={vi.fn().mockResolvedValue(idle)}
        create={vi.fn()}
        cancel={vi.fn()}
        onOpenProject={vi.fn()}
      />,
    );
    expect(screen.getByText(fr.projectCreation.noLake)).toBeInTheDocument();
    cleanup();
    render(
      <CreateProjectCard
        t={fr}
        locale="fr"
        lakeInstalled
        getStatus={vi.fn().mockResolvedValue({ ...idle, workspaceRoot: null })}
        create={vi.fn()}
        cancel={vi.fn()}
        onOpenProject={vi.fn()}
      />,
    );
    expect(await screen.findByText(fr.projectCreation.noWorkspace)).toBeInTheDocument();
  });

  it('offers to share the Mathlib of mathlib-demo, by default once it is installed', async () => {
    const shareable: ProjectCreationStatusResponse = {
      ...idle,
      share: {
        available: true,
        source: `${idle.workspaceRoot}/mathlib-demo`,
        toolchain: 'leanprover/lean4:v4.37.0-rc2',
        mathlibRev: 'dee8aebd1fb112149d288e7514efd6949189b4e1',
      },
    };
    const create = vi.fn().mockResolvedValue({ ...shareable, busy: true, name: 'Partage' });
    render(
      <CreateProjectCard
        t={fr}
        locale="fr"
        lakeInstalled
        getStatus={vi.fn().mockResolvedValue(shareable)}
        create={create}
        cancel={vi.fn()}
        onOpenProject={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: fr.projectCreation.open }));
    const shareOption = screen.getByLabelText(new RegExp(`^${fr.projectCreation.shareMathlib}`));
    await waitFor(() => expect(shareOption).toBeChecked());
    expect(screen.getByText(/Lean v4\.37\.0-rc2, Mathlib dee8aeb/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(fr.projectCreation.nameLabel), {
      target: { value: 'Partage' },
    });
    fireEvent.click(screen.getByRole('button', { name: fr.projectCreation.next }));
    expect(screen.getByText('lake build')).toBeInTheDocument();
    expect(
      screen.getByText(/Aucun téléchargement\. Le projet déclare les paquets/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: fr.projectCreation.start }));
    await waitFor(() => expect(create).toHaveBeenCalledWith('Partage', 'share'));
  });

  it('cannot share a Mathlib that is not installed yet', async () => {
    render(
      <CreateProjectCard
        t={fr}
        locale="fr"
        lakeInstalled
        getStatus={vi.fn().mockResolvedValue(idle)}
        create={vi.fn()}
        cancel={vi.fn()}
        onOpenProject={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: fr.projectCreation.open }));
    expect(screen.getByLabelText(new RegExp(`^${fr.projectCreation.shareMathlib}`))).toBeDisabled();
    expect(screen.getByText(fr.projectCreation.shareUnavailable)).toBeInTheDocument();
    expect(screen.getByLabelText(new RegExp(`^${fr.projectCreation.withMathlib}`))).toBeChecked();
  });
});
