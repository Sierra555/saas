import LearningCard from "@/app/components/LearningCard";
import SubjectFilter from "@/app/components/SubjectFilter";
import { getAllLearnings } from "@/app/lib/actions/learning.actions";
import { getSubjectColor } from "@/app/lib/utils";
import { SearchParams } from "@/app/types";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Suspense } from "react";

const LearningsLibrary = async ({
	searchParams,
}: SearchParams) => {
	const filters = await searchParams;
	const { subject = "", topic = "" } = filters;

	const learnings = await getAllLearnings({
		subject,
		topic,
	});

	return (
		<main>
			<section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
				<div>
					<p className="text-xs font-bold tracking-[0.14em] text-primary uppercase">
						Library
					</p>
					<h1>My Courses</h1>
				</div>
				<Suspense fallback={<div className="h-11" />}>
					<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
						<SubjectFilter />
						<Link
							href="/learnings/new"
							className="btn-primary"
						>
							<Plus className="size-4" />
							New lesson
						</Link>
					</div>
				</Suspense>
			</section>
			<section className="companions-grid">
				{learnings.length ? (
					learnings.map((learning) => (
						<LearningCard
							key={learning.id}
							{...learning}
							color={
								getSubjectColor(
									learning.subject,
									"default"
								) as string
							}
						/>
					))
				) : (
					<p className="text-sm text-muted-foreground">
						No lessons yet. Create one to get started.
					</p>
				)}
			</section>
		</main>
	);
};

export default LearningsLibrary;
