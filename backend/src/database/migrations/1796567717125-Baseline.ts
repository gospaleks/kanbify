import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The schema as it stood when migrations were introduced (December 2026).
 *
 * The production database predates migrations: TypeORM's `synchronize` created
 * its schema. On a database that already has it, this migration does nothing
 * and is only recorded as applied. On an empty database it creates everything.
 * Every later migration is an ordinary, unconditional one.
 */
export class Baseline1796567717125 implements MigrationInterface {
  name = 'Baseline1796567717125';

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('users')) {
      return;
    }

    await queryRunner.query(
      `CREATE TYPE "public"."card_history_action_enum" AS ENUM('CREATED', 'MOVED', 'UPDATED', 'ASSIGNED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "card_history" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "action" "public"."card_history_action_enum" NOT NULL, "payload" jsonb, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "cardId" uuid, "actorId" uuid, CONSTRAINT "PK_8fb8e22d70ab0a338ac935ed3f5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_beb467056dc9a39cc07f9f9ca0" ON "card_history" ("cardId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "tags" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "boardId" uuid, CONSTRAINT "UQ_5e4820662c32bfc5dc4b519fdd7" UNIQUE ("boardId", "name"), CONSTRAINT "PK_e7dc17249a1148a1970748eda99" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "cards" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying NOT NULL, "description" text, "dueDate" TIMESTAMP, "position" double precision NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "columnId" uuid, "createdById" uuid, "assignedToId" uuid, CONSTRAINT "PK_5f3269634705fdff4a9935860fc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cards_assignedTo_createdAt" ON "cards" ("assignedToId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cards_column_position" ON "cards" ("columnId", "position") `,
    );
    await queryRunner.query(
      `CREATE TABLE "board_columns" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying NOT NULL, "position" double precision NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "boardId" uuid, CONSTRAINT "PK_e3da51ad65560ca495d3a621d32" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_board_columns_board_position" ON "board_columns" ("boardId", "position") `,
    );
    await queryRunner.query(
      `CREATE TABLE "boards" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying NOT NULL, "description" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_606923b0b068ef262dfdcd18f44" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."board_members_role_enum" AS ENUM('ADMIN', 'MEMBER')`,
    );
    await queryRunner.query(
      `CREATE TABLE "board_members" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "role" "public"."board_members_role_enum" NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "boardId" uuid, "userId" uuid, CONSTRAINT "UQ_345cd31bb32ae01f9fbc5ac3a1c" UNIQUE ("boardId", "userId"), CONSTRAINT "PK_6994cea1393b5fa3a0dd827a9f7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_type_enum" AS ENUM('BOARD_MEMBER_ADDED', 'BOARD_MEMBER_REMOVED', 'BOARD_MEMBER_ROLE_UPDATED', 'CARD_ASSIGNED', 'CARD_MOVED', 'CARD_UPDATED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "notifications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "type" "public"."notifications_type_enum" NOT NULL, "payload" jsonb, "isRead" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, "triggeredById" uuid, "cardId" uuid, "boardId" uuid, CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_notifications_user_createdAt" ON "notifications" ("userId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "username" character varying NOT NULL, "password" character varying NOT NULL, "firstName" character varying NOT NULL, "lastName" character varying NOT NULL, "bio" text, "avatarUrl" text, "avatarPublicId" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "UQ_fe0bb3f6520ee0469504521e710" UNIQUE ("username"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "chat_messages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "content" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "boardId" uuid, "senderId" uuid, CONSTRAINT "PK_40c55ee0e571e268b0d3cd37d10" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_chat_messages_board_createdAt" ON "chat_messages" ("boardId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "card_tags" ("cardId" uuid NOT NULL, "tagId" uuid NOT NULL, CONSTRAINT "PK_046f6ffc58f8577b2afb9ac6273" PRIMARY KEY ("cardId", "tagId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3ec63f6e6de1603047cb3d1d1b" ON "card_tags" ("cardId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_be6e09109bd21ced466dadaaf6" ON "card_tags" ("tagId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "card_history" ADD CONSTRAINT "FK_beb467056dc9a39cc07f9f9ca06" FOREIGN KEY ("cardId") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "card_history" ADD CONSTRAINT "FK_41e2cfa1f68bc5ccb30de290a92" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tags" ADD CONSTRAINT "FK_65ab83a5de384d63e90be1166c2" FOREIGN KEY ("boardId") REFERENCES "boards"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cards" ADD CONSTRAINT "FK_aba53d80092e2fffe0d70e641b7" FOREIGN KEY ("columnId") REFERENCES "board_columns"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cards" ADD CONSTRAINT "FK_f6c4a23229e3fa778273eb89502" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cards" ADD CONSTRAINT "FK_a7e3325987012667f301c169231" FOREIGN KEY ("assignedToId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "board_columns" ADD CONSTRAINT "FK_9e515afed89e82e566e83caca37" FOREIGN KEY ("boardId") REFERENCES "boards"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "board_members" ADD CONSTRAINT "FK_8dfe924ec592792320086ebb692" FOREIGN KEY ("boardId") REFERENCES "boards"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "board_members" ADD CONSTRAINT "FK_2af5912734e7fbedc23afd07adc" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_692a909ee0fa9383e7859f9b406" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_4d03b0b38074b109f71d27fb1c8" FOREIGN KEY ("triggeredById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_c8bfc825c46d853c9d129f31290" FOREIGN KEY ("cardId") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_42f20a5d3e8837315ed6be08142" FOREIGN KEY ("boardId") REFERENCES "boards"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_messages" ADD CONSTRAINT "FK_f481f598bfda791dd75e5206a5a" FOREIGN KEY ("boardId") REFERENCES "boards"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_messages" ADD CONSTRAINT "FK_fc6b58e41e9a871dacbe9077def" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "card_tags" ADD CONSTRAINT "FK_3ec63f6e6de1603047cb3d1d1be" FOREIGN KEY ("cardId") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "card_tags" ADD CONSTRAINT "FK_be6e09109bd21ced466dadaaf6f" FOREIGN KEY ("tagId") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "card_tags" DROP CONSTRAINT "FK_be6e09109bd21ced466dadaaf6f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "card_tags" DROP CONSTRAINT "FK_3ec63f6e6de1603047cb3d1d1be"`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_messages" DROP CONSTRAINT "FK_fc6b58e41e9a871dacbe9077def"`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_messages" DROP CONSTRAINT "FK_f481f598bfda791dd75e5206a5a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_42f20a5d3e8837315ed6be08142"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_c8bfc825c46d853c9d129f31290"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_4d03b0b38074b109f71d27fb1c8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_692a909ee0fa9383e7859f9b406"`,
    );
    await queryRunner.query(
      `ALTER TABLE "board_members" DROP CONSTRAINT "FK_2af5912734e7fbedc23afd07adc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "board_members" DROP CONSTRAINT "FK_8dfe924ec592792320086ebb692"`,
    );
    await queryRunner.query(
      `ALTER TABLE "board_columns" DROP CONSTRAINT "FK_9e515afed89e82e566e83caca37"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cards" DROP CONSTRAINT "FK_a7e3325987012667f301c169231"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cards" DROP CONSTRAINT "FK_f6c4a23229e3fa778273eb89502"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cards" DROP CONSTRAINT "FK_aba53d80092e2fffe0d70e641b7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tags" DROP CONSTRAINT "FK_65ab83a5de384d63e90be1166c2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "card_history" DROP CONSTRAINT "FK_41e2cfa1f68bc5ccb30de290a92"`,
    );
    await queryRunner.query(
      `ALTER TABLE "card_history" DROP CONSTRAINT "FK_beb467056dc9a39cc07f9f9ca06"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_be6e09109bd21ced466dadaaf6"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3ec63f6e6de1603047cb3d1d1b"`,
    );
    await queryRunner.query(`DROP TABLE "card_tags"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_chat_messages_board_createdAt"`,
    );
    await queryRunner.query(`DROP TABLE "chat_messages"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_notifications_user_createdAt"`,
    );
    await queryRunner.query(`DROP TABLE "notifications"`);
    await queryRunner.query(`DROP TYPE "public"."notifications_type_enum"`);
    await queryRunner.query(`DROP TABLE "board_members"`);
    await queryRunner.query(`DROP TYPE "public"."board_members_role_enum"`);
    await queryRunner.query(`DROP TABLE "boards"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_board_columns_board_position"`,
    );
    await queryRunner.query(`DROP TABLE "board_columns"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_cards_column_position"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_cards_assignedTo_createdAt"`,
    );
    await queryRunner.query(`DROP TABLE "cards"`);
    await queryRunner.query(`DROP TABLE "tags"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_beb467056dc9a39cc07f9f9ca0"`,
    );
    await queryRunner.query(`DROP TABLE "card_history"`);
    await queryRunner.query(`DROP TYPE "public"."card_history_action_enum"`);
  }
}
